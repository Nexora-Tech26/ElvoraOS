import St from 'gi://St';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {previewGeometry,windowMenuEntries} from './taskbar-model.js';

// Non-modal preview: hovering must never steal the focused application's keys.
export class WindowPreviews {
    constructor(owner){
        this.owner=owner;this.actor=null;this.anchor=null;this._pending=null;
        this._showId=0;this._hideId=0;this._capture=0;this._signals=[];
    }
    _cancel(key){if(this[key]){GLib.source_remove(this[key]);this[key]=0;}}
    _allowed(button){
        const o=this.owner;
        return !o._disabling&&!o._dragging&&o._layoutHealthy&&o._root?.visible&&
            button.mapped&&o._monitor&&!Main.sessionMode.isLocked&&!Main.sessionMode.isGreeter&&
            !o._menus.some(({menu})=>menu.isOpen)&&
            !global.display.get_monitor_in_fullscreen(o._monitor.index)&&!Main.overview.visible;
    }
    hover(button,app){
        this._cancel('_showId');
        if(!button.hover){this.leave();return;}
        this._cancel('_hideId');
        if(this.anchor===button&&this.actor)return;
        this.close();
        if(!this._allowed(button)||!app.get_windows().some(w=>!w.is_skip_taskbar()))return;
        this._pending=button;
        this._showId=GLib.timeout_add(GLib.PRIORITY_DEFAULT,280,()=>{
            this._showId=0;this._pending=null;
            if(button.hover)this.open(button,app,false);
            return GLib.SOURCE_REMOVE;
        });
    }
    leave(){
        this._cancel('_showId');this._pending=null;
        if(!this.actor||this._keyboard||this._hideId)return;
        this._hideId=GLib.timeout_add(GLib.PRIORITY_DEFAULT,240,()=>{
            this._hideId=0;
            if(!this.anchor?.hover&&!this.actor?.hover)this.close();
            return GLib.SOURCE_REMOVE;
        });
    }
    open(button,app,keyboard=false){
        if(!this._allowed(button))return false;
        this.close();
        const windows=app.get_windows().filter(w=>!w.is_skip_taskbar());
        const [x,y]=button.get_transformed_position(),[width,height]=button.get_transformed_size();
        const g=previewGeometry(this.owner._monitor,{x,y,width,height},this.owner._vertical,windows.length);
        if(!g)return false;
        try{
            this.anchor=button;this._keyboard=keyboard;
            const active=global.workspace_manager.get_active_workspace_index();
            const entries=windows.map(window=>({window,focused:window===global.display.focus_window,
                minimized:window.minimized,sticky:window.is_on_all_workspaces(),
                workspace:window.get_workspace()?.index()??active}));
            const {visible,remaining}=windowMenuEntries(entries,active,g.limit);
            const actor=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,reactive:true,
                track_hover:true,style_class:'popup-menu-content elvora-taskbar-preview',clip_to_allocation:true});
            this.actor=actor;this._rows=[];
            const heading=new St.Label({text:app.get_name(),style_class:'elvora-preview-heading'});
            heading.clutter_text.ellipsize=Pango.EllipsizeMode.END;
            actor.add_child(heading);
            for(const {window,focused,minimized,workspace,sticky} of visible){
                const title=window.get_title()||app.get_name();
                const row=new St.Button({style_class:'button elvora-preview-row',can_focus:true,reactive:true,
                    accessible_name:title,height:76});
                const content=new St.BoxLayout({style_class:'elvora-preview-row-content'});
                content.add_child(this.owner._windowPreview(window,app));
                const labels=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,x_expand:true,
                    y_align:Clutter.ActorAlign.CENTER});
                const label=new St.Label({text:title,style_class:'elvora-window-title',x_expand:true});
                label.clutter_text.ellipsize=Pango.EllipsizeMode.END;
                labels.add_child(label);
                labels.add_child(new St.Label({text:(sticky?'All workspaces':'Workspace '+(workspace+1))+
                    (minimized?' · Minimized':focused?' · Active':''),style_class:'elvora-window-details'}));
                content.add_child(labels);row.set_child(content);
                row.connect('clicked',()=>{
                    this.close();
                    if(app.get_windows().includes(window)){Main.activateWindow(window);Main.overview.hide();}
                });
                actor.add_child(row);this._rows.push(row);
            }
            if(remaining){
                const more=new St.Button({label:'More windows ('+remaining+')',can_focus:true,style_class:'button elvora-preview-more'});
                more.connect('clicked',()=>{this.close();Main.overview.show();});
                actor.add_child(more);this._rows.push(more);
            }
            actor.set_position(g.x,g.y);actor.set_size(g.width,g.height);
            actor.connect('notify::hover',()=>{if(actor.hover)this._cancel('_hideId');else this.leave();});
            actor.connect('key-press-event',(_a,event)=>this._key(event));
            Main.uiGroup.add_child(actor);
            this._capture=global.stage.connect('captured-event',(_stage,event)=>{
                if(event.type()===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                    const wasKeyboard=this._keyboard;this.close(wasKeyboard);
                    return wasKeyboard?Clutter.EVENT_STOP:Clutter.EVENT_PROPAGATE;
                }
                if(event.type()===Clutter.EventType.BUTTON_PRESS){
                    const target=global.stage.get_event_actor(event);
                    if(!target||(!actor.contains(target)&&!button.contains(target)&&target!==actor&&target!==button))this.close();
                }
                return Clutter.EVENT_PROPAGATE;
            });
            for(const window of windows){
                this._signals.push([window,window.connect('unmanaged',()=>this.close(this._keyboard))]);
            }
            this._signals.push([app,app.connect('windows-changed',()=>this.close(this._keyboard))]);
            if(this.owner._motionEnabled()){
                actor.opacity=0;actor.set_pivot_point(this.owner._vertical?0:.5,this.owner._vertical ? .5 : 1);
                actor.set_scale(.96,.96);
                actor.ease({opacity:255,scale_x:1,scale_y:1,duration:190,mode:Clutter.AnimationMode.EASE_OUT_CUBIC});
            }
            if(keyboard)this._rows[0]?.grab_key_focus();
            return true;
        }catch(error){this.close();console.warn('[Elvora Taskbar] Window preview unavailable: '+error.message);return false;}
    }
    _key(event){
        const key=event.get_key_symbol(),rows=this._rows;
        if(!rows?.length)return Clutter.EVENT_PROPAGATE;
        const index=rows.indexOf(global.stage.get_key_focus());
        const back=key===Clutter.KEY_Up||key===Clutter.KEY_ISO_Left_Tab||
            (key===Clutter.KEY_Tab&&(event.get_state()&Clutter.ModifierType.SHIFT_MASK));
        if([Clutter.KEY_Up,Clutter.KEY_Down,Clutter.KEY_Tab,Clutter.KEY_ISO_Left_Tab].includes(key)){
            rows[(index<0?(back?rows.length-1:0):(index+(back?-1:1)+rows.length)%rows.length)].grab_key_focus();
            return Clutter.EVENT_STOP;
        }
        return Clutter.EVENT_PROPAGATE;
    }
    close(restoreFocus=false){
        this._cancel('_showId');this._cancel('_hideId');this._pending=null;
        const anchor=this.anchor,actor=this.actor;
        this.anchor=this.actor=null;this._keyboard=false;this._rows=[];
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        for(const [object,id] of this._signals.splice(0)){try{object.disconnect(id);}catch(_){}}
        actor?.destroy();
        if(restoreFocus&&anchor?.mapped)anchor.grab_key_focus();
    }
}
