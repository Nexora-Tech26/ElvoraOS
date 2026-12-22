import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {TimerModel} from './notch-layout.mjs';

// One session timer, independent of display hotplug and panel visibility.
export class NotchTimer{
    constructor(){this.model=new TimerModel(5);this._listeners=new Set();}
    _now(){return GLib.get_monotonic_time()/1000;}
    subscribe(fn){this._listeners.add(fn);return ()=>this._listeners.delete(fn);}
    _emit(){for(const fn of this._listeners){try{fn();}catch(e){console.warn('[Elvora Timer] '+e.message);}}}
    _stop(){if(this._source){GLib.source_remove(this._source);this._source=0;}}
    _finish(){try{Main.notify('Timer finished','Your Elvora timer is complete.');}catch(_){}}
    _tick(){
        if(this.model.tick(this._now()))this._finish();
        this._emit();
    }
    setMinutes(n){if(this.model.state==='running'||this.model.state==='paused')return;this.model.setMinutes(n);this._emit();}
    toggle(){
        if(this.model.state==='running'){
            const now=this._now();if(this.model.tick(now))this._finish();else this.model.pause(now);
            this._stop();this._emit();return;
        }
        if(!this.model.start(this._now()))return;
        this._stop();this._source=GLib.timeout_add(GLib.PRIORITY_DEFAULT,250,()=>{
            this._tick();if(this.model.state!=='running'){this._source=0;return GLib.SOURCE_REMOVE;}return GLib.SOURCE_CONTINUE;
        });this._emit();
    }
    reset(){this._stop();this.model.reset();this._emit();}
    destroy(){this._stop();this._listeners.clear();this.model.reset();}
}
