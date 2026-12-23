import {smoothScroll} from './smooth-scroll.js';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {globalMenuLayout,providerEntries,globalDropdownLayout,nodeAt,nodeSignature,currentAction} from './global-menu-layout.mjs';
import {parseColor} from './motion.mjs';
import {AttachedPanel} from './attached-panel.js';

// Host the original Orbit buttons (and their original PopupMenus) rather than
// reconstructing their labels or actions. Their D-Bus provider remains intact.
export class GlobalMenu {
    constructor(root,geometry,color,monitor,onFailure,onOpen=()=>{}){
        this.layout=globalMenuLayout(geometry);
        if(!this.layout)throw new Error('Global menu does not fit');
        this._root=root;this._color=color;this._onOpen=onOpen;this._records=new Map();this._active=false;this._geometry=geometry;this._monitor=monitor;
        try{
            this._button=new St.ScrollView({style_class:'elvora-global-menu-host',visible:false,
                reactive:true,hscrollbar_policy:St.PolicyType.EXTERNAL??St.PolicyType.NEVER,vscrollbar_policy:St.PolicyType.NEVER});
            this._row=new St.BoxLayout({style_class:'elvora-global-menu-bar',x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
            this._button.set_child(this._row);smoothScroll(this._button,true);
            this._empty=new St.Label({text:'',style_class:'elvora-global-menu-empty',y_align:Clutter.ActorAlign.CENTER});
            this._row.add_child(this._empty);
            this._appName=new St.Label({style_class:'elvora-global-menu-app',text:'Desktop',visible:false,reactive:false});
            this._appName.clutter_text.ellipsize=Pango.EllipsizeMode.END;
            this.updateMonitor(monitor);
            Main.layoutManager.addChrome(this._button,{affectsStruts:false,trackFullscreen:false});
            Main.layoutManager.addChrome(this._appName,{affectsStruts:false,trackFullscreen:false});
            this._focusId=global.display.connect('notify::focus-window',()=>{this.close(true);this._refresh();});
            this.setColor(color);
        }catch(e){this.destroy();throw e;}
    }
    get _open(){return Boolean(this._dropdown)||[...this._records.values()].some(r=>r.button.menu?.isOpen);}
    updateMonitor(m){
        this._monitor=m;
        for(const [actor,b] of [[this._button,this.layout.button],[this._appName,this.layout.app]]){
            actor?.set_position(m.x+b.x,m.y+b.y);actor?.set_size(b.width,b.height);
        }
    }
    sync(visible){
        this._active=Boolean(visible);
        if(!visible){this.close(true);this._release();this._button.hide();this._appName.hide();this._stopTimer();return;}
        this._button.show();this._appName.show();this._refresh();
        if(!this._timer)this._timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,150,()=>{this._refresh();return GLib.SOURCE_CONTINUE;});
    }
    _stopTimer(){if(this._timer){GLib.source_remove(this._timer);this._timer=0;}}
    _adopt(button,target=this._row){
        const actor=button.container, parent=actor.get_parent();
        if(!parent||parent===target)return;
        const r={button,actor,parent,index:parent.get_children().indexOf(actor),menu:button.menu,target};
        this._records.set(actor,r);
        try{
            r.menu?.close();
            parent.remove_child(actor);
            target.add_child(actor);
            button.add_style_class_name('elvora-global-menu-native');
            r.menu?.box?.add_style_class_name('elvora-global-menu-popup');
            r.menuSignal=r.menu?.connect('open-state-changed',(_menu,open)=>{
                if(open&&this._active){
                    this._onOpen();
                    if(this._root&&typeof r.button.elvoraMenuSnapshot==='function'){
                        this._closeDropdown();
                        this._pending=r;
                        this._menuIdle=GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE,()=>{
                            this._menuIdle=0;this._pending=null;
                            if(this._active&&this._records.has(r.actor)&&r.menu?.isOpen)this._showDropdown(r);
                            return GLib.SOURCE_REMOVE;
                        });
                    }
                }
            });
            r.destroySignal=actor.connect('destroy',()=>{
                this._records.delete(actor);
                if(r.menuSignal)try{r.menu.disconnect(r.menuSignal);}catch(_){}
            });
        }catch(error){this._restore(actor,r);throw error;}
    }
    _restore(actor,r){
        if(this._dropdown?.record===r)this._closeDropdown();
        this._records.delete(actor);
        if(r.menuSignal)try{r.menu.disconnect(r.menuSignal);}catch(_){}
        if(r.destroySignal)try{actor.disconnect(r.destroySignal);}catch(_){}
        try{r.menu?.close();}catch(_){}
        try{r.button.remove_style_class_name('elvora-global-menu-native');r.menu?.box?.remove_style_class_name('elvora-global-menu-popup');}catch(_){}
        // Do not steal a widget that Orbit has already moved or destroyed.
        try{
            if(actor.get_parent()===r.target)r.target.remove_child(actor);
            if(!actor.get_parent())r.parent.insert_child_at_index(actor,Math.min(Math.max(0,r.index),r.parent.get_n_children()));
        }catch(e){console.warn('[Elvora Global Menu] Restore: '+e.message);}
    }
    _release(){for(const [actor,r] of [...this._records])this._restore(actor,r);}
    _refresh(){
        if(!this._active)return;
        try{
            const win=global.display.focus_window;
            const app=win?Shell.WindowTracker.get_default().get_window_app(win):null;
            this._appName.text=app?.get_name()??(win?(win.get_wm_class?.()||'Application'):'Desktop');
            const entries=providerEntries(Main.panel.statusArea);
            const wanted=new Set(entries.map(e=>e.button.container));
            for(const [actor,r] of [...this._records])if(!wanted.has(actor))this._restore(actor,r);
            for(const e of entries)if(!this._records.has(e.button.container))this._adopt(e.button);
            const ordered=entries.map(e=>e.button.container).filter(a=>a.get_parent()===this._row);
            for(const [index,actor] of ordered.entries()){
                if(this._row.get_children()[index]!==actor)this._row.set_child_at_index(actor,index);
            }
            this._empty.visible=ordered.length===0;
            const [,natural]=this._row.get_preferred_width(-1);
            const next=globalMenuLayout(this._geometry,natural+8);
            if(next&&next.button.width!==this.layout.button.width){this.layout=next;this.updateMonitor(this._monitor);}

        }catch(e){console.warn('[Elvora Global Menu] '+e.message);}
    }
    _showDropdown(record){
        let snapshot;
        try{snapshot=record.button.elvoraMenuSnapshot();}catch(_){return;}
        if(!snapshot?.items?.length||!snapshot.items.some(n=>typeof n?.label==='string'))return;
        const focus=global.display.focus_window;if(!focus)return;
        const [x]=record.actor.get_transformed_position(),[w]=record.actor.get_transformed_size();
        const layout=globalDropdownLayout(this._geometry,x+w/2-this._monitor.x);if(!layout)return;
        try{
            const actor=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-global-menu-attached',visible:false,reactive:true,clip_to_allocation:true});
            const c=layout.content;actor.set_position(c.x,c.y);actor.set_size(c.width,c.height);this._root.add_child(actor);
            const d={record,focus,source:snapshot.source,actor,layout,path:[],surface:null};
            this._dropdown=d;
            d.surface=new AttachedPanel(this._root,this._geometry,this._color,()=>{actor.visible=true;},p=>{actor.visible=p>=.85;actor.opacity=255;});
            record.menu.close(false);
            this._renderDropdown(d,snapshot);
            if(!d.surface.show(layout.spec))throw new Error('Menu attachment unavailable');
            this._root.set_child_above_sibling(actor,null);
            d.reveal=GLib.timeout_add(GLib.PRIORITY_DEFAULT,450,()=>{d.reveal=0;if(this._dropdown===d)actor.visible=true;return GLib.SOURCE_REMOVE;});
            d.capture=global.stage.connect('captured-event',(_stage,event)=>{
                if(event.type()===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){this._closeDropdown();return Clutter.EVENT_STOP;}
                if(event.type()===Clutter.EventType.BUTTON_PRESS||event.type()===Clutter.EventType.TOUCH_BEGIN){
                    const t=global.stage.get_event_actor(event);if(!t||!actor.contains(t))this._closeDropdown();
                }
                return Clutter.EVENT_PROPAGATE;
            });
        }catch(e){this._closeDropdown();console.warn('[Elvora Menu] '+e.message);}
    }
    _renderDropdown(d,snapshot){
        d.actor.destroy_all_children();
        const nodes=d.path.length?nodeAt(snapshot.items,d.path)?.children:snapshot.items;
        if(!Array.isArray(nodes)){this._closeDropdown();return;}
        const heading=new St.Label({text:d.path.length?'‹  '+(nodeAt(snapshot.items,d.path)?.label??'Menu'):snapshot.label??'Menu',style_class:'elvora-global-menu-heading'});
        if(d.path.length){
            const back=new St.Button({can_focus:true,style_class:'elvora-global-menu-action',child:heading});
            back.connect('clicked',()=>{d.path.pop();this._renderDropdown(d,snapshot);});d.actor.add_child(back);
        }else d.actor.add_child(heading);
        const scroll=new St.ScrollView({x_expand:true,y_expand:true});smoothScroll(scroll);d.actor.add_child(scroll);
        const list=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-global-menu-list'});scroll.set_child(list);
        for(const [index,n] of nodes.entries()){
            if(n?.separator){list.add_child(new St.Widget({style_class:'elvora-global-menu-divider'}));continue;}
            if(typeof n?.label!=='string')continue;
            const path=[...d.path,index],signature=nodeSignature(n);
            const row=new St.BoxLayout({style_class:'elvora-global-menu-entry'});
            const label=new St.Label({text:n.label,x_expand:true});label.clutter_text.ellipsize=Pango.EllipsizeMode.END;row.add_child(label);
            if(n.children||n.accel)row.add_child(new St.Label({text:n.children?'›':String(n.accel),style_class:'elvora-global-menu-accel'}));
            const b=new St.Button({child:row,style_class:'elvora-global-menu-action',can_focus:n.enabled!==false,reactive:n.enabled!==false,opacity:n.enabled===false?125:255});list.add_child(b);
            b.connect('clicked',()=>{
                if(this._dropdown!==d||global.display.focus_window!==d.focus){this._closeDropdown();return;}
                let fresh;try{fresh=d.record.button.elvoraMenuSnapshot();}catch(_){this._closeDropdown();return;}
                const current=nodeAt(fresh?.items,path);
                if(fresh?.source!==d.source||!current||nodeSignature(current)!==signature){this._closeDropdown();return;}
                if(Array.isArray(current.children)){d.path=path;this._renderDropdown(d,fresh);return;}
                const action=currentAction(fresh,d.source,path,signature,global.display.focus_window,d.focus);
                this._closeDropdown();if(action)try{action();}catch(e){console.warn('[Elvora Menu] Action: '+e.message);}
            });
        }
    }
    _closeDropdown(){
        if(this._menuIdle){GLib.source_remove(this._menuIdle);this._menuIdle=0;}
        this._pending=null;
        const d=this._dropdown;this._dropdown=null;if(!d)return;
        if(d.reveal)GLib.source_remove(d.reveal);
        if(d.capture)global.stage.disconnect(d.capture);
        d.actor.destroy();d.surface?.destroy();
    }
    close(){this._closeDropdown();for(const r of this._records.values())try{r.menu?.close();}catch(_){}}
    setColor(color){
        this._color=color;this._dropdown?.surface?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#241C2C':'#F8F0FF';
        this._button?.set_style('color: '+ink+';');this._appName?.set_style('color: '+ink+';');
    }
    destroy(){
        this._active=false;this._stopTimer();this.close(true);this._release();
        if(this._focusId){global.display.disconnect(this._focusId);this._focusId=0;}
        for(const actor of [this._button,this._appName])if(actor){try{if(actor.get_parent())Main.layoutManager.removeChrome(actor);}finally{actor.destroy();}}
    }
}
