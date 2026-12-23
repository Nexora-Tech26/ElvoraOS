import Clutter from 'gi://Clutter';
import St from 'gi://St';
import GLib from 'gi://GLib';
import {ActorMotion} from './motion-driver.js';
import {workspaceRailLayout,workspaceWindow,adjacentWorkspace} from './workspaces.mjs';
import {parseColor} from './motion.mjs';

// Native workspace activation preserves GNOME/Mutter animations, gestures,
// dynamic workspaces and window ownership. Only the indicator is ours.
export class WorkspaceRail {
    constructor(parent,geometry,color){
        this.layout=workspaceRailLayout(geometry);
        if(!this.layout)throw new Error('Workspace rail does not fit');
        this._manager=global.workspace_manager;
        this._signals=[];this._buttons=[];this._key='';this._color=color;
        this._root=null;this._marker=null;this._motion=null;this._position=null;
        try{
            const l=this.layout;
            this._root=new Clutter.Actor({name:'elvora-workspace-rail',reactive:true,layout_manager:new Clutter.FixedLayout()});
            this._root.set_position(l.x,l.y);this._root.set_size(l.width,l.height);
            parent.add_child(this._root);
            this._marker=new St.Widget({reactive:false,can_focus:false,visible:false,style_class:'elvora-workspace-marker'});
            this._marker.set_size(l.size,l.size);
            this._root.add_child(this._marker);
            this._motion=new ActorMotion(this._marker);
            this._root.connect('scroll-event',(_actor,event)=>{
                const d=event.get_scroll_direction();
                const direction=[Clutter.ScrollDirection.UP,Clutter.ScrollDirection.LEFT].includes(d)?-1:
                    [Clutter.ScrollDirection.DOWN,Clutter.ScrollDirection.RIGHT].includes(d)?1:0;
                if(d===Clutter.ScrollDirection.SMOOTH){
                    const [dx,dy]=event.get_scroll_delta();
                    const delta=Math.abs(dy)>=Math.abs(dx)?dy:dx;
                    this._scrollDelta=(this._scrollDelta??0)+delta;
                    const now=GLib.get_monotonic_time();
                    if(Math.abs(this._scrollDelta)>=1&&now-(this._scrollAt??0)>180000){
                        this._step(Math.sign(this._scrollDelta));this._scrollDelta=0;this._scrollAt=now;
                    }
                    return Clutter.EVENT_STOP;
                }
                if(!direction)return Clutter.EVENT_PROPAGATE;
                this._scrollDelta=0;this._step(direction);return Clutter.EVENT_STOP;
            });
            for(const signal of ['active-workspace-changed','notify::n-workspaces'])
                this._signals.push(this._manager.connect(signal,()=>this._refresh()));
            this._refresh();
        }catch(error){this.destroy();throw error;}
    }
    _activate(index){
        if(!Number.isInteger(index)||index<0||index>=this._manager.n_workspaces)return;
        this._manager.get_workspace_by_index(index)?.activate(global.get_current_time());
    }
    _step(direction){
        const index=adjacentWorkspace(this._manager.n_workspaces,this._manager.get_active_workspace_index(),direction);
        if(index!==null)this._activate(index);
    }
    _refresh(){
        const current=this._manager.get_active_workspace_index();
        const view=workspaceWindow(this._manager.n_workspaces,current,this.layout.capacity);
        const key=JSON.stringify(view);
        const l=this.layout;
        if(key!==this._key){
            this._key=key;
            for(const b of this._buttons)b.destroy();
            this._buttons=[];
            this._motion.cancel();
            this._position=null;
            for(const index of view.indices){
                const b=new St.Button({label:String(index+1),
                    accessible_name:'Workspace '+(index+1),
                    style_class:'elvora-workspace-button',reactive:true,can_focus:true,track_hover:true});
                b._workspaceIndex=index;
                b.set_position(0,this._buttons.length*(l.size+l.gap));
                b.set_size(l.size,l.size);
                b.connect('clicked',()=>this._activate(index));
                b.connect('key-press-event',(_actor,event)=>{
                    const key=event.get_key_symbol();
                    if(key===Clutter.KEY_Up||key===Clutter.KEY_Down){
                        this._step(key===Clutter.KEY_Up?-1:1);return Clutter.EVENT_STOP;
                    }
                    return Clutter.EVENT_PROPAGATE;
                });
                this._root.add_child(b);this._buttons.push(b);
            }
        }
        const slot=view.indices.indexOf(current);
        this._marker.visible=slot>=0;
        if(slot>=0){
            const to=slot*(l.size+l.gap);
            if(this._position===null){this._position=to;this._marker.set_position(0,to);}
            else if(to!==this._target){
                const apply=value=>{this._position=value;this._marker.set_position(0,value);};
                if(!this._motion.retarget(to,apply,'shape'))
                    this._motion.animate(this._position,to,apply,'shape');
            }
            this._target=to;
        }
        this._style(current);
    }
    _style(current){
        const rgb=parseColor(this._color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const light=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179;
        const ink=light?'#101010':'#FFFFFF',accent=light?'#574078':'#D6BDF7',onAccent=light?'#FFFFFF':'#271936';
        const marker='background-color: '+accent+';';
        if(marker!==this._markerStyle){this._markerStyle=marker;this._marker.set_style(marker);}
        for(const b of this._buttons){
            const active=b._workspaceIndex===current;
            const style='color: '+(active?onAccent:ink)+';';
            if(b._lastStyle!==style){b._lastStyle=style;b.set_style(style);}
            b.accessible_name='Workspace '+(b._workspaceIndex+1)+(active?', active':'');
        }
    }
    setColor(color){if(this._color!==color){this._color=color;this._style(this._manager.get_active_workspace_index());}}
    destroy(){
        for(const id of this._signals.splice(0))this._manager.disconnect(id);
        this._motion?.dispose();this._motion=null;
        this._root?.destroy();this._root=null;this._buttons=[];
    }
}
