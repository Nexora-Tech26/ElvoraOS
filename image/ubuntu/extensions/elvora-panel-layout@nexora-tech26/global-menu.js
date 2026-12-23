import {smoothScroll} from './smooth-scroll.js';
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {globalMenuLayout,providerEntries,clipboardIndicator} from './global-menu-layout.mjs';
import {parseColor} from './motion.mjs';

// Host the original Orbit buttons (and their original PopupMenus) rather than
// reconstructing their labels or actions. Their D-Bus provider remains intact.
export class GlobalMenu {
    constructor(root,geometry,color,monitor,onFailure,onOpen=()=>{}){
        this.layout=globalMenuLayout(geometry);
        if(!this.layout)throw new Error('Global menu does not fit');
        this._onOpen=onOpen;this._records=new Map();this._active=false;this._geometry=geometry;this._monitor=monitor;
        try{
            this._button=new St.ScrollView({style_class:'elvora-global-menu-host',visible:false,
                reactive:true,hscrollbar_policy:St.PolicyType.EXTERNAL??St.PolicyType.NEVER,vscrollbar_policy:St.PolicyType.NEVER});
            this._row=new St.BoxLayout({style_class:'elvora-global-menu-bar',x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
            this._button.set_child(this._row);smoothScroll(this._button,true);
            this._empty=new St.Label({text:'No application menu',style_class:'elvora-global-menu-empty',y_align:Clutter.ActorAlign.CENTER});
            this._row.add_child(this._empty);
            this._clipboard=new St.BoxLayout({style_class:'elvora-global-menu-clipboard',visible:false,x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
            this._appName=new St.Label({style_class:'elvora-global-menu-app',text:'Desktop',visible:false,reactive:false});
            this._appName.clutter_text.ellipsize=Pango.EllipsizeMode.END;
            this.updateMonitor(monitor);
            Main.layoutManager.addChrome(this._button,{affectsStruts:false,trackFullscreen:false});
            Main.layoutManager.addChrome(this._appName,{affectsStruts:false,trackFullscreen:false});
            Main.layoutManager.addChrome(this._clipboard,{affectsStruts:false,trackFullscreen:false});
            this._focusId=global.display.connect('notify::focus-window',()=>{this.close(true);this._refresh();});
            this.setColor(color);
        }catch(e){this.destroy();throw e;}
    }
    get _open(){return [...this._records.values()].some(r=>r.button.menu?.isOpen);}
    updateMonitor(m){
        this._monitor=m;
        for(const [actor,b] of [[this._button,this.layout.button],[this._appName,this.layout.app],[this._clipboard,this.layout.clipboard]]){
            actor?.set_position(m.x+b.x,m.y+b.y);actor?.set_size(b.width,b.height);
        }
    }
    sync(visible){
        this._active=Boolean(visible);
        if(!visible){this.close(true);this._release();this._button.hide();this._appName.hide();this._clipboard.hide();this._stopTimer();return;}
        this._button.show();this._appName.show();this._clipboard.show();this._refresh();
        if(!this._timer)this._timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,150,()=>{this._refresh();return GLib.SOURCE_CONTINUE;});
    }
    _stopTimer(){if(this._timer){GLib.source_remove(this._timer);this._timer=0;}}
    _adopt(button,target=this._row,kind='menu'){
        const actor=button.container, parent=actor.get_parent();
        if(!parent||parent===target)return;
        const r={button,actor,parent,index:parent.get_children().indexOf(actor),menu:button.menu,target,kind};
        this._records.set(actor,r);
        try{
            r.menu?.close();
            parent.remove_child(actor);
            target.add_child(actor);
            button.add_style_class_name(kind==='clipboard'?'elvora-global-menu-clipboard-button':'elvora-global-menu-native');
            r.menu?.box?.add_style_class_name('elvora-global-menu-popup');
            r.menuSignal=r.menu?.connect('open-state-changed',(_menu,open)=>{
                if(open&&this._active)this._onOpen();
            });
            r.destroySignal=actor.connect('destroy',()=>{
                this._records.delete(actor);
                if(r.menuSignal)try{r.menu.disconnect(r.menuSignal);}catch(_){}
            });
        }catch(error){this._restore(actor,r);throw error;}
    }
    _restore(actor,r){
        this._records.delete(actor);
        if(r.menuSignal)try{r.menu.disconnect(r.menuSignal);}catch(_){}
        if(r.destroySignal)try{actor.disconnect(r.destroySignal);}catch(_){}
        try{r.menu?.close();}catch(_){}
        try{r.button.remove_style_class_name(r.kind==='clipboard'?'elvora-global-menu-clipboard-button':'elvora-global-menu-native');r.menu?.box?.remove_style_class_name('elvora-global-menu-popup');}catch(_){}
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
            const clip=clipboardIndicator(Main.panel.statusArea);
            const wanted=new Set([...entries.map(e=>e.button.container),...(clip?[clip.container]:[])]);
            for(const [actor,r] of [...this._records])if(!wanted.has(actor))this._restore(actor,r);
            for(const e of entries)if(!this._records.has(e.button.container))this._adopt(e.button);
            if(clip&&!this._records.has(clip.container))this._adopt(clip,this._clipboard,'clipboard');
            this._clipboard.visible=Boolean(clip);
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
    close(){for(const r of this._records.values())try{r.menu?.close();}catch(_){}}
    setColor(color){
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#241C2C':'#F8F0FF';
        this._button?.set_style('color: '+ink+';');this._appName?.set_style('color: '+ink+';');this._clipboard?.set_style('color: '+ink+';');
    }
    destroy(){
        this._active=false;this._stopTimer();this.close(true);this._release();
        if(this._focusId){global.display.disconnect(this._focusId);this._focusId=0;}
        for(const actor of [this._button,this._appName,this._clipboard])if(actor){try{if(actor.get_parent())Main.layoutManager.removeChrome(actor);}finally{actor.destroy();}}
    }
}
