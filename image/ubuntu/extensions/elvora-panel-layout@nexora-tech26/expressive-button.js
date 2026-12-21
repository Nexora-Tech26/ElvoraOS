import St from 'gi://St';
import Clutter from 'gi://Clutter';
import {ShapeSurface} from './shape-surface.js';
import {componentContract,selectState,componentColors} from './components.mjs';

// Future Shell consumers can use the native St.Button, with a nonreactive
// Cairo surface underneath. Keep one native keyboard/accessibility target.
export class ExpressiveButton {
    constructor({label,component='textButton',palette,toggle=false,onActivate}){
        if(typeof label!=='string'||!label.trim())throw new TypeError('Button label required');
        const definition=componentContract().components[component];
        if(!definition)throw new RangeError('Unknown component');
        this._component=component;this._palette=palette;this._disabled=false;
        this.actor=new St.Button({style_class:'elvora-shared-button',reactive:true,can_focus:true,
            track_hover:true,toggle_mode:toggle,accessible_name:label});
        this.actor.set_size(...definition.minimum);
        this._content=new St.Widget({layout_manager:new Clutter.BinLayout(),reactive:false});
        this._surface=new ShapeSurface({component,color:componentColors(palette,component,'rest').background});
        this._surface.actor.set({x_expand:true,y_expand:true});
        this._label=new St.Label({text:label,x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        this._content.add_child(this._surface.actor);this._content.add_child(this._label);
        this.actor.set_child(this._content);
        this._signals=['notify::hover','notify::pressed','notify::checked','notify::reactive'].map(s=>this.actor.connect(s,()=>this._sync()));
        this._signals.push(this.actor.connect('clicked',()=>{if(!this._disabled)onActivate?.(this.actor.checked);}));
        this._signals.push(this.actor.connect('destroy',()=>this._release()));
        this._sync();
    }
    _sync(){
        if(!this.actor)return;
        const state=selectState({disabled:this._disabled,pressed:this.actor.pressed,
            selected:this.actor.checked,hover:this.actor.hover});
        const colors=componentColors(this._palette,this._component,state);
        this._surface.setState(state);this._surface.setColor(colors.background);
        this._label.set_style('color: '+colors.foreground+';');
    }
    setPalette(palette){this._palette=palette;this._sync();}
    setEnabled(enabled){
        if(!this.actor)return;
        this._disabled=!enabled;
        this.actor.set({reactive:!!enabled,can_focus:!!enabled});this._sync();
    }
    _release(){
        if(!this.actor)return;
        for(const id of this._signals)this.actor.disconnect(id);
        this._signals=[];
        this._surface.destroy();this.actor=null;
    }
    destroy(){const actor=this.actor;this._release();actor?.destroy();}
}
