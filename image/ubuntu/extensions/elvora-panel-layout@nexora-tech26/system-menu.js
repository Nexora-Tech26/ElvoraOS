import {smoothScroll} from './smooth-scroll.js';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GioUnix from 'gi://GioUnix';
import St from 'gi://St';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import {AttachedPanel} from './attached-panel.js';
import {systemMenuLayout,SYSTEM_SHORTCUTS,actionAvailable,resolveShortcut} from './system-menu-layout.mjs';
import {SESSION_ACTIONS} from './power-layout.mjs';
import {parseColor} from './motion.mjs';

export class SystemMenu {
    constructor(root,geometry,color,monitor,onFailure,onOpen=()=>{}){
        this.layout=systemMenuLayout(geometry);if(!this.layout)throw new Error('System menu does not fit');
        this._root=root;this._onOpen=onOpen;this._onFailure=onFailure;this._signals=[];this._items=[];
        try{
            this._button=new St.Button({style_class:'elvora-system-menu-trigger',can_focus:true,visible:false,accessible_name:'Elvora System Menu'});
            const row=new St.BoxLayout({x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
            row.add_child(new St.Icon({icon_name:'elvora-menu-symbolic',icon_size:24}));
            this._button.set_child(row);this.updateMonitor(monitor);
            Main.layoutManager.addChrome(this._button,{affectsStruts:false,trackFullscreen:false});
            this._button.connect('clicked',()=>{try{if(this._open)this.close();else this.open();}catch(e){this.close(true);this._onFailure(e);}});
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                this._content.visible=Boolean(this._open&&p>=.88);
                this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                if(this._content.visible&&this._focus){this._focus=false;this._items.find(b=>b.can_focus)?.grab_key_focus();}
            });
            this._build();this.setColor(color);
        }catch(e){this.destroy();throw e;}
    }
    get visible(){return Boolean(this._button?.visible);}
    updateMonitor(monitor){const b=this.layout.button;this._button?.set_position(monitor.x+b.x,monitor.y+b.y);this._button?.set_size(b.width,b.height);}
    sync(visible){if(!visible)this.close(true);this._button.visible=Boolean(visible);}
    _heading(parent,text){parent.add_child(new St.Label({text,style_class:'elvora-system-menu-heading'}));}
    _item(parent,title,icon,activate){
        const b=new St.Button({style_class:'elvora-system-menu-item',can_focus:true,x_expand:true,accessible_name:title});
        const row=new St.BoxLayout({style_class:'elvora-system-menu-row'});
        row.add_child(new St.Icon({icon_name:icon,icon_size:18}));
        row.add_child(new St.Label({text:title,y_align:Clutter.ActorAlign.CENTER,x_expand:true}));
        b.set_child(row);b.connect('clicked',()=>{try{activate();}catch(e){console.warn('[Elvora System Menu] '+e.message);this._status.text='Action unavailable';this._status.visible=true;}});
        parent.add_child(b);this._items.push(b);return b;
    }
    _enabled(b,enabled){b.reactive=b.can_focus=Boolean(enabled);b.opacity=enabled?255:125;}
    _build(){
        const c=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-system-menu-content',reactive:true,visible:false,clip_to_allocation:true});
        this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);this._root.add_child(this._content);
        this._content.add_child(new St.Label({text:'ElvoraOS',style_class:'elvora-system-menu-title'}));
        this._scroll=new St.ScrollView({x_expand:true,y_expand:true});smoothScroll(this._scroll);this._content.add_child(this._scroll);
        this._body=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-system-menu-content'});this._scroll.set_child(this._body);
        this._status=new St.Label({text:'',visible:false,style_class:'elvora-system-menu-heading'});this._content.add_child(this._status);
        this._content.connect('key-press-event',(_actor,event)=>{
            const key=event.get_key_symbol();
            if(![Clutter.KEY_Up,Clutter.KEY_Down,Clutter.KEY_Tab,Clutter.KEY_ISO_Left_Tab].includes(key))return Clutter.EVENT_PROPAGATE;
            const items=this._items.filter(b=>b.can_focus);if(!items.length)return Clutter.EVENT_PROPAGATE;
            const index=items.indexOf(global.stage.get_key_focus());
            const back=key===Clutter.KEY_Up||key===Clutter.KEY_ISO_Left_Tab||(key===Clutter.KEY_Tab&&Boolean(event.get_state()&Clutter.ModifierType.SHIFT_MASK));
            const chosen=items[index<0?(back?items.length-1:0):(index+(back?-1:1)+items.length)%items.length];
            chosen.grab_key_focus();ensureActorVisibleInScrollView(this._scroll,chosen);return Clutter.EVENT_STOP;
        });
    }
    _lookup(id){try{return Shell.AppSystem.get_default().lookup_app(id)??GioUnix.DesktopAppInfo.new(id);}catch(_){return null;}}
    _populate(){
        this._body.destroy_all_children();this._items=[];this._actionsItems=new Map();
        this._heading(this._body,'System');
        for(const shortcut of SYSTEM_SHORTCUTS){
            const app=resolveShortcut(shortcut,id=>this._lookup(id));if(!app)continue;
            this._item(this._body,shortcut.label,shortcut.icon,()=>{
                if(typeof app.activate==='function')app.activate();
                else app.launch([],global.create_app_launch_context(0,-1));
                this.close(true);
            });
        }
        let recent=false;
        try{recent=Gio.Settings.new('org.gnome.desktop.privacy').get_boolean('remember-recent-files');}catch(_){}
        let files=null;try{files=GioUnix.DesktopAppInfo.new('org.gnome.Nautilus.desktop');}catch(_){}
        if(recent&&files)this._item(this._body,'Recent files','document-open-recent-symbolic',()=>{
            if(!Gio.Settings.new('org.gnome.desktop.privacy').get_boolean('remember-recent-files'))return this.close(true);
            files.launch_uris(['recent:///'],global.create_app_launch_context(0,-1));this.close(true);
        });
        this._heading(this._body,'Session');
        for(const action of SESSION_ACTIONS){
            const b=this._item(this._body,action.label,action.icon,()=>{
                if(!actionAvailable(this._actions,action,Main.sessionMode))return this._syncActions();
                this._actions.activateAction(action.id);this.close(true);
            });
            this._actionsItems.set(action.id,b);
            this._signals.push(this._actions.connect('notify::'+action.property,()=>this._syncActions()));
        }
        this._actions.forceUpdate();this._syncActions();
    }
    _syncActions(){for(const a of SESSION_ACTIONS){const b=this._actionsItems?.get(a.id);if(b)this._enabled(b,actionAvailable(this._actions,a,Main.sessionMode));}}
    open(){
        if(this._open||!this.visible)return;
        this._onOpen();this._open=true;this._focus=true;this._actions=SystemActions.getDefault();
        this._status.visible=false;this._populate();this._scroll.vadjustment.value=0;
        if(!this._panel.show(this.layout.spec))throw new Error('System menu surface unavailable');
        this._root.set_child_above_sibling(this._content,null);this._button.checked=true;
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                this.close();this._button.grab_key_focus();return Clutter.EVENT_STOP;
            }
            if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                const target=global.stage.get_event_actor(event);
                if(!target||(!this._content.contains(target)&&!this._button.contains(target)&&target!==this._button&&target!==this._content))this.close();
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    close(immediate=false){
        this._open=false;this._focus=false;
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        for(const id of this._signals.splice(0)){try{this._actions.disconnect(id);}catch(_){}}
        this._actions=null;
        if(this._content){
            const focus=global.stage.get_key_focus();if(focus&&this._content.contains(focus))global.stage.set_key_focus(null);
            this._content.visible=false;
        }
        if(this._button)this._button.checked=false;
        if(immediate)this._panel?.reset();else this._panel?.close();
    }
    setColor(color){
        this._panel?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#101010':'#FFFFFF';
        this._button?.set_style('color: '+ink+'; background-color: transparent;');this._content?.set_style('color: '+ink+';');
    }
    destroy(){
        this.close(true);this._panel?.destroy();this._content?.destroy();
        if(this._button){try{if(this._button.get_parent())Main.layoutManager.removeChrome(this._button);}finally{this._button.destroy();}}
    }
}
