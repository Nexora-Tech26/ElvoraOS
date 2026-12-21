// Hide native date-menu container only while the replacement is visible.
// Do not destroy/reparent the clock, or overwrite another provider's
// original hidden state.
export class NativeClockLease {
    constructor(){this._actor=null;this._signal=0;this._wasVisible=false;}
    sync(actor){
        if(actor===this._actor)return;
        this.release();
        if(!actor)return;
        this._actor=actor;this._wasVisible=actor.visible;
        try{
            this._signal=actor.connect('notify::visible',()=>{
                if(this._actor===actor&&actor.visible)actor.hide();
            });
            actor.hide();
        }catch(error){this.release();throw error;}
    }
    release(){
        const actor=this._actor,id=this._signal,visible=this._wasVisible;
        this._actor=null;this._signal=0;this._wasVisible=false;
        if(!actor)return;
        try{if(id)actor.disconnect(id);}catch(_){/* session replaced actor */}
        try{if(visible)actor.show();}catch(_){/* session replaced actor */}
    }
}
