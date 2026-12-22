import GObject from 'gi://GObject';
// Mutter emits overlay-key only for the unmodified tap. Do not edit the
// user's overlay-key setting or intercept ordinary Super combinations.
export class SuperLease {
    constructor(display,run){this._display=display;this._run=run;this._native=0;this._custom=0;}
    acquire(){
        if(this._custom)return true;
        try{
            const native=GObject.signal_handler_find(this._display,{signalId:'overlay-key'});
            if(!native)return false;
            GObject.signal_handler_block(this._display,native);this._native=native;
            this._custom=this._display.connect('overlay-key',()=>this._run());
            return true;
        }catch(e){this.release();console.warn('[Elvora Start] Native Super retained: '+e.message);return false;}
    }
    release(){
        const custom=this._custom,native=this._native;this._custom=this._native=0;
        try{if(custom)this._display.disconnect(custom);}catch(_){}
        try{if(native&&GObject.signal_handler_is_connected(this._display,native))GObject.signal_handler_unblock(this._display,native);}catch(_){}
    }
}
