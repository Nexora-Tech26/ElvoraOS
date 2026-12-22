import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import {AttachedPanel} from './attached-panel.js';
import {NativeClockLease} from './native-clock-lease.js';
import {globalMenuLayout,providerEntries,nodeAt,nodeSignature,currentAction} from './global-menu-layout.mjs';
import {parseColor} from './motion.mjs';

export class GlobalMenu {
    constructor(root,geometry,color,monitor,onFailure,onOpen=()=>{}){
        this.layout=globalMenuLayout(geometry);if(!this.layout)throw new Error('Global menu does not fit');
        this._root=root;this._onOpen=onOpen;this._leases=new Map();this._entries=[];this._items=[];
        try{
            this._button=new St.Button({style_class:'elvora-global-menu-trigger',can_focus:true,visible:false,accessible_name:'Application menu'});
            const row=new St.BoxLayout({style_class:'elvora-global-menu-row'});
            this._title=new St.Label({text:'Application menu',x_expand:true,y_align:Clutter.ActorAlign.CENTER});
            this._title.clutter_text.ellipsize=Pango.EllipsizeMode.END;
            row.add_child(this._title);row.add_child(new St.Icon({icon_name:'pan-down-symbolic',icon_size:12}));
            this._button.set_child(row);this.updateMonitor(monitor);
            Main.layoutManager.addChrome(this._button,{affectsStruts:false,trackFullscreen:false});
            this._button.connect('clicked',()=>{try{if(this._open)this.close();else this.open();}catch(e){this._recover(e);}});
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                this._content.visible=Boolean(this._open&&p>=.88);
                this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                if(this._content.visible&&this._focus){this._focus=false;this._items.find(b=>b.can_focus)?.grab_key_focus();}
            });
            this._build();this.setColor(color);
            this._focusId=global.display.connect('notify::focus-window',()=>{this.close(true);this._release();this._button.hide();this._failedWindow=null;});
        }catch(e){this.destroy();throw e;}
    }
    updateMonitor(m){const b=this.layout.button;this._button?.set_position(m.x+b.x,m.y+b.y);this._button?.set_size(b.width,b.height);}
    sync(visible){
        this._active=Boolean(visible);
        if(!visible){this.close(true);this._release();this._button.hide();this._stopTimer();return;}
        this._refresh();
        if(!this._timer)this._timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,250,()=>{this._refresh();return GLib.SOURCE_CONTINUE;});
    }
    _stopTimer(){if(this._timer){GLib.source_remove(this._timer);this._timer=0;}}
    _release(){for(const lease of this._leases.values())lease.release();this._leases.clear();this._entries=[];}
    _recover(e){
        console.warn('[Elvora Global Menu] Native fallback: '+e.message);
        this.close(true);this._release();this._button.hide();this._failedWindow=global.display.focus_window;
    }
    _refresh(){
        if(!this._active)return;
        try{
            const win=global.display.focus_window;
            if(!win||win===this._failedWindow){this.close(true);this._release();this._button.hide();return;}
            const entries=providerEntries(Main.panel.statusArea);
            if(!entries.length){this.close(true);this._release();this._button.hide();return;}
            if(this._open&&(win!==this._openWindow||this._entries.length!==entries.length||
                entries.some((e,i)=>e.button!==this._entries[i].button)))this.close(true);
            // Lease only the provider containers; do not hide the underlying
            // buttons whose visibility indicates the currently supplied menu.
            const candidates=new Set(entries.map(e=>e.button.container));
            for(const [actor,lease] of this._leases){if(!candidates.has(actor)){lease.release();this._leases.delete(actor);}}
            for(const e of entries){
                const actor=e.button.container;if(this._leases.has(actor))continue;
                e.button.menu?.close();
                const lease=new NativeClockLease();this._leases.set(actor,lease);lease.sync(actor);
            }
            this._entries=entries;
            const app=Shell.WindowTracker.get_default().get_window_app(win);
            this._title.text=app?.get_name()??'Application menu';
            this._button.accessible_name=this._title.text+' menu';this._button.show();
            if(this._open&&this._category){
                const snapshot=this._category.button.elvoraMenuSnapshot();
                if(!snapshot||snapshot.source!==this._source){this._home();return;}
                // Source identity changes on a provider rebuild; a fresh snapshot
                // is checked again for every activation, not just on refresh.
            }
        }catch(e){this._recover(e);}
    }
    _build(){
        const c=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-global-menu-content',reactive:true,visible:false,clip_to_allocation:true});
        this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);this._root.add_child(this._content);
        this._heading=new St.Label({style_class:'elvora-global-menu-heading'});this._heading.clutter_text.ellipsize=Pango.EllipsizeMode.END;
        this._content.add_child(this._heading);
        this._scroll=new St.ScrollView({x_expand:true,y_expand:true});this._content.add_child(this._scroll);
        this._body=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-global-menu-content'});this._scroll.set_child(this._body);
        this._content.connect('key-press-event',(_actor,event)=>{
            const key=event.get_key_symbol();
            if(key===Clutter.KEY_Left&&this._category){this._back();return Clutter.EVENT_STOP;}
            if(![Clutter.KEY_Up,Clutter.KEY_Down,Clutter.KEY_Tab,Clutter.KEY_ISO_Left_Tab].includes(key))return Clutter.EVENT_PROPAGATE;
            const items=this._items.filter(b=>b.can_focus);if(!items.length)return Clutter.EVENT_PROPAGATE;
            const i=items.indexOf(global.stage.get_key_focus());
            const back=key===Clutter.KEY_Up||key===Clutter.KEY_ISO_Left_Tab||(key===Clutter.KEY_Tab&&Boolean(event.get_state()&Clutter.ModifierType.SHIFT_MASK));
            const chosen=items[i<0?(back?items.length-1:0):(i+(back?-1:1)+items.length)%items.length];
            chosen.grab_key_focus();ensureActorVisibleInScrollView(this._scroll,chosen);return Clutter.EVENT_STOP;
        });
    }
    _clear(){this._body.destroy_all_children();this._items=[];this._scroll.vadjustment.value=0;}
    _row(title,callback,{enabled=true,detail='',icon=null}={}){
        const b=new St.Button({style_class:'elvora-global-menu-item',can_focus:enabled,reactive:enabled,x_expand:true,opacity:enabled?255:125,accessible_name:title});
        const row=new St.BoxLayout({style_class:'elvora-global-menu-row'});
        if(icon)row.add_child(new St.Icon({icon_name:icon,icon_size:16}));
        const text=new St.Label({text:title,x_expand:true,y_align:Clutter.ActorAlign.CENTER});text.clutter_text.ellipsize=Pango.EllipsizeMode.END;row.add_child(text);
        if(detail)row.add_child(new St.Label({text:detail,style_class:'elvora-global-menu-detail',y_align:Clutter.ActorAlign.CENTER}));
        b.set_child(row);if(enabled)b.connect('clicked',()=>{try{callback();}catch(e){this._recover(e);}});
        this._body.add_child(b);this._items.push(b);
    }
    _focusFirst(){if(this._content.visible)this._items.find(b=>b.can_focus)?.grab_key_focus();else this._focus=true;}
    _home(){
        this._category=null;this._source=null;this._path=[];this._clear();this._heading.text=this._title.text;
        for(const entry of this._entries){
            const s=entry.button.elvoraMenuSnapshot();if(!s?.label||!s.items?.length)continue;
            this._row(s.label,()=>{this._category=entry;this._source=s.source;this._path=[];entry.button.elvoraRequestRefresh?.();this._showCategory();},{detail:entry.kind==='shortcut'?'Shortcut':'',icon:'go-next-symbolic'});
        }
        if(!this._items.length)this._row('Use the menu inside the application',()=>{},{enabled:false});
        this._focusFirst();
    }
    _back(){if(this._path.length){this._path.pop();this._showCategory();}else this._home();}
    _showCategory(){
        const fresh=this._category?.button.elvoraMenuSnapshot();
        if(!fresh||fresh.source!==this._source)return this._home();
        const parent=this._path.length?nodeAt(fresh.items,this._path):null;
        const nodes=this._path.length?parent?.children:fresh.items;
        if(!Array.isArray(nodes))return this._home();
        this._clear();this._heading.text=parent?.label??fresh.label;
        this._row('Back',()=>this._back(),{icon:'go-previous-symbolic'});
        for(const [index,n] of nodes.slice(0,300).entries()){
            if(n.separator){this._body.add_child(new St.Widget({style_class:'elvora-global-menu-divider'}));continue;}
            if(!n.label)continue;
            const path=[...this._path,index],signature=nodeSignature(n);
            const enabled=n.enabled!==false&&(Array.isArray(n.children)||typeof n.onActivate==='function');
            const icon=n.children?'go-next-symbolic':n.ornament===PopupMenu.Ornament.CHECK?'object-select-symbolic':n.ornament===PopupMenu.Ornament.DOT?'radio-checked-symbolic':null;
            this._row(n.label,()=>{
                if(n.children){this._path=path;this._showCategory();return;}
                const entry=this._category;
                if(!providerEntries(Main.panel.statusArea).some(e=>e.button===entry.button))return this.close(true);
                const action=currentAction(entry.button.elvoraMenuSnapshot(),this._source,path,signature,global.display.focus_window,this._openWindow);
                if(!action)return this._home();
                this.close(true);action();
            },{enabled,detail:String(n.accel??''),icon});
        }
        this._focusFirst();
    }
    open(){
        if(this._open||!this._button.visible)return;
        this._onOpen();this._open=true;this._openWindow=global.display.focus_window;
        this._home();if(!this._panel.show(this.layout.spec))throw new Error('Application menu surface unavailable');
        this._root.set_child_above_sibling(this._content,null);this._button.checked=true;
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){this.close();this._button.grab_key_focus();return Clutter.EVENT_STOP;}
            if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                const t=global.stage.get_event_actor(event);
                if(!t||(!this._content.contains(t)&&!this._button.contains(t)&&t!==this._button&&t!==this._content))this.close();
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    close(immediate=false){
        this._open=false;this._focus=false;this._category=null;this._source=null;this._openWindow=null;
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        if(this._content){const f=global.stage.get_key_focus();if(f&&this._content.contains(f))global.stage.set_key_focus(null);this._content.hide();}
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
        this._active=false;this._stopTimer();this.close(true);this._release();
        if(this._focusId){global.display.disconnect(this._focusId);this._focusId=0;}
        this._panel?.destroy();this._content?.destroy();
        if(this._button){try{if(this._button.get_parent())Main.layoutManager.removeChrome(this._button);}finally{this._button.destroy();}}
    }
}
