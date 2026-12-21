import Clutter from 'gi://Clutter';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {workAreaPlan} from './work-area.mjs';

// Register GNOME Shell's native struts, not window movement hooks or direct
// workspace strut rewrites. Other providers (panel/dock) remain independent.
export class WorkAreaReservation {
    constructor(monitor,geometry) {
        this._plan=workAreaPlan(monitor,geometry);
        if(!this._plan)throw new Error('Invalid Elvora work area');
        this._actors=[];
    }
    get active(){return this._actors.length===4;}
    sync(enabled) {
        if(!enabled){this.release();return;}
        if(this.active)return;
        try{
            for(const rect of this._plan.struts){
                const actor=new Clutter.Actor({name:'elvora-frame-strut-'+rect.edge,
                    reactive:false,visible:true,opacity:0});
                // Own the actor before any fallible operation. Destroying
                // attached actors also untracks them in GNOME Shell.
                this._actors.push(actor);
                actor.set_position(rect.x,rect.y);
                actor.set_size(rect.width,rect.height);
                Main.layoutManager.addChrome(actor,{affectsStruts:true,trackFullscreen:false});
            }
        }catch(error){
            this.release();
            throw error;
        }
    }
    release() {
        for(const actor of this._actors.splice(0)){
            try{
                if(actor.get_parent()===Main.layoutManager.uiGroup)
                    Main.layoutManager.removeChrome(actor);
            }catch(error){
                console.warn('[Elvora Work Area] Remove chrome: '+error.message);
            }finally{
                // Independent destroy also handles partial registration.
                try{actor.destroy();}
                catch(error){console.warn('[Elvora Work Area] Destroy: '+error.message);}
            }
        }
    }
    destroy(){this.release();}
}
