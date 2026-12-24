import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {MotionTrack,mixColor,parseColor} from './motion.mjs';

// One actor-bound compositor timeline. It is not a setInterval: Clutter emits
// frame timestamps at the refresh cadence of the actor's rendering clock.
export class ActorMotion {
    constructor(actor) {
        this._actor=actor;
        this._timeline=null;
        this._ids=[];
        this._generation=0;
        this._track=null;
        this._apply=null;
        this._complete=null;
        this._lastStamp=0;
        this._settings=Gio.Settings.new('org.gnome.desktop.interface');
        this._signal=this._settings.connect('changed::enable-animations',()=>{
            if (!this._settings.get_boolean('enable-animations')) this.finish();
        });
        this._destroyId=actor.connect('destroy',()=>this.dispose());
    }
    _now() { return GLib.get_monotonic_time()/1000; }
    _stop() {
        this._generation++;
        const timeline=this._timeline;
        this._timeline=null;
        if (timeline) {
            for (const id of this._ids) timeline.disconnect(id);
            this._ids=[];
            timeline.stop();
        }
    }
    // A caller provides the current rendered value; old callbacks cannot apply
    // after a replacement, destruction, cancellation or reduced-motion change.
    animate(from,to,apply,role='panel',complete=null) {
        if (!this._actor) return;
        this._stop();
        this._apply=apply;
        this._complete=complete;
        const reduced=!this._settings.get_boolean('enable-animations');
        this._track=new MotionTrack(from,{role,bounded:true,reduced});
        this._lastStamp=this._now();
        this._track.retarget(to,this._lastStamp);
        this._begin();
    }
    // Same-property reversal keeps the last displayed position and velocity.
    retarget(to,apply,role=this._track?.role??'panel',complete=null) {
        if (!this._track||!this._actor) return false;
        this._stop();
        const track=this._track;
        this._apply=apply;
        this._complete=complete;
        track.reduced=!this._settings.get_boolean('enable-animations');
        track.retarget(to,this._lastStamp,role);
        this._begin();
        return true;
    }
    _begin() {
        const track=this._track, apply=this._apply;
        this._rendered=undefined;
        if (!track.active||this._actor.mapped===false) {this.finish();return;}
        const generation=this._generation;
        try {
            this._timeline=Clutter.Timeline.new_for_actor(this._actor,track.ms);
            const start=track.start;
            let previous=-1;
            this._ids.push(this._timeline.connect('new-frame',(_timeline,elapsed)=>{
                if (generation!==this._generation || elapsed<=previous) return;
                previous=elapsed;
                this._lastStamp=start+elapsed;
                const frame=track.sample(this._lastStamp);
                // Bounded springs can hold the same position for several refreshes.
                if (frame.value===this._rendered) return;
                this._rendered=frame.value;
                try { apply(frame.value); } catch (_) { this.cancel(); }
            }));
            this._ids.push(this._timeline.connect('completed',()=>{
                if (generation===this._generation) this.finish();
            }));
            this._timeline.start();
        } catch (_) {
            // Unsupported frame clock: apply the end state, never strand UI.
            this.finish();
        }
    }
    color(from,to,apply) {
        parseColor(from);parseColor(to);
        this.animate(0,1,t=>apply(mixColor(from,to,t)),'color');
    }
    cancel() {
        this._stop();
        if (this._track) this._track.cancel(this._lastStamp);
        this._track=this._apply=this._complete=null;
    }
    finish() {
        this._stop();
        const track=this._track, apply=this._apply, complete=this._complete;
        this._track=this._apply=this._complete=null;
        if (track&&apply) {
            try {
                const end=track.finish();
                if (end!==this._rendered) apply(end);
                complete?.();
            } catch (_) { /* destroyed actor */ }
        }
    }
    dispose() {
        this.cancel();
        if (this._signal) this._settings.disconnect(this._signal);
        this._signal=0;
        if (this._destroyId&&this._actor) this._actor.disconnect(this._destroyId);
        this._destroyId=0;this._actor=null;
    }
}
