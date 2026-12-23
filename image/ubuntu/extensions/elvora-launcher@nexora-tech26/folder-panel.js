import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {ensureActorVisibleInScrollView} from 'resource:///org/gnome/shell/misc/animationUtils.js';
import {AttachedPanel} from '../elvora-panel-layout@nexora-tech26/attached-panel.js';
import {frameGeometry,frameColor} from '../elvora-panel-layout@nexora-tech26/frame.mjs';
import {parseColor} from '../elvora-panel-layout@nexora-tech26/motion.mjs';
import {folderLayout} from '../elvora-panel-layout@nexora-tech26/folder-layout.mjs';
import {closeFramePanels} from '../elvora-panel-layout@nexora-tech26/frame-state.mjs';
import {smoothScroll} from '../elvora-panel-layout@nexora-tech26/smooth-scroll.js';
import {folderEntries} from './taskbar-model.js';

// No indexing, thumbnail generation or file history. Enumerate at most one
// bounded batch only when the user explicitly opens a shortcut.
export class FolderPanel {
    constructor(owner){this.owner=owner;this.anchor=null;this.actor=null;this._rows=[];}
    toggle(button,dir,title){
        if(this.anchor===button&&this.actor){this.close(true,true);return true;}
        this.close();
        const o=this.owner,m=o._monitor;
        if(!m||!o._lane||!o._vertical||!o._root?.visible||Main.sessionMode.isLocked||Main.sessionMode.isGreeter||Main.overview.visible)return false;
        const [x,y]=button.get_transformed_position(),[width,height]=button.get_transformed_size();
        const frame=frameGeometry(m.width,m.height),g=folderLayout(frame,{x:x-m.x,y:y-m.y,width,height});
        if(!g)return false;
        try{
            closeFramePanels();o._previews?.close();
            for(const {menu} of o._menus)if(menu.isOpen)menu.close(false);
            this.anchor=button;this._rows=[];
            let palette;
            try{const [ok,bytes]=GLib.file_get_contents(GLib.build_filenamev([GLib.get_user_state_dir(),'elvora','material-expressive','palette.json']));if(ok&&bytes.length<=32768)palette=JSON.parse(new TextDecoder().decode(bytes));}catch(_){}
            const color=frameColor(palette,o._interface.get_string('color-scheme')==='prefer-dark'?'dark':'light');
            const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
            this._root=new St.Widget({reactive:false,layout_manager:new Clutter.FixedLayout()});
            this._root.set_position(m.x,m.y);this._root.set_size(m.width,m.height);Main.layoutManager.addChrome(this._root,{affectsInputRegion:false,affectsStruts:false,trackFullscreen:false});
            const c=g.content;
            const actor=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-folder-panel',reactive:true,clip_to_allocation:true,opacity:255,visible:false});
            this.actor=actor;actor.set_position(c.x,c.y);actor.set_size(c.width,c.height);
            actor.set_style('color: '+(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#17131C':'#F8F3FF')+';');
            this._surface=new AttachedPanel(this._root,frame,color,()=>{if(!this._failure)this._failure=GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE,()=>{this._failure=0;this.close();return GLib.SOURCE_REMOVE;});},p=>{
                if(this.actor!==actor)return;
                actor.visible=p>=.85;actor.reactive=p>=.85;actor.opacity=255;
                if(p>=.99&&this._focus){this._focus=false;this._rows[0]?.grab_key_focus();}
            });
            this._root.add_child(actor);
            Main.layoutManager.trackChrome(actor,{affectsInputRegion:true,affectsStruts:false,trackFullscreen:false});this._chrome=true;
            const heading=new St.Label({text:title,style_class:'elvora-folder-title'});actor.add_child(heading);
            const path=GLib.get_user_special_dir(dir);
            const home=Gio.File.new_for_path(GLib.get_home_dir()),folder=path?Gio.File.new_for_path(path):null;
            const actions=new St.BoxLayout({style_class:'elvora-folder-actions'});actor.add_child(actions);
            this._row(actions,'Open folder','folder-open-symbolic',()=>o._launch(folder??home),true);
            this._row(actions,'Home','user-home-symbolic',()=>o._launch(home),true);
            const scroll=new St.ScrollView({x_expand:true,y_expand:true,hscrollbar_policy:St.PolicyType.NEVER,vscrollbar_policy:St.PolicyType.AUTOMATIC});smoothScroll(scroll);actor.add_child(scroll);this._scroll=scroll;
            const list=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-folder-list'});scroll.set_child(list);
            const status=new St.Label({text:folder?'Loading…':'Folder unavailable',style_class:'elvora-folder-status'});list.add_child(status);
            if(folder)this._load(folder,list,status);
            // Show only after content has been attached, using the same parent
            // and stacking as the Cairo shape. No independent absolute chrome.
            this._focus=true;
            if(!this._surface.show(g.spec))throw new Error('Folder surface unavailable');
            this._root.set_child_above_sibling(actor,null);
            // Failsafe for compositor animation interruption: never leave a
            // painted frame with content at zero opacity.
            this._reveal=GLib.timeout_add(GLib.PRIORITY_DEFAULT,450,()=>{
                this._reveal=0;if(this.actor===actor){actor.visible=true;actor.reactive=true;actor.opacity=255;if(this._focus){this._focus=false;this._rows[0]?.grab_key_focus();}}return GLib.SOURCE_REMOVE;
            });
            this._capture=global.stage.connect('captured-event',(_stage,event)=>{
                const type=event.type();
                if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){this.close(true,true);return Clutter.EVENT_STOP;}
                if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                    const t=global.stage.get_event_actor(event);
                    if(!t||(!actor.contains(t)&&!button.contains(t)&&t!==actor&&t!==button))this.close();
                }
                return Clutter.EVENT_PROPAGATE;
            });
            actor.connect('key-press-event',(_a,event)=>{
                const k=event.get_key_symbol();if(![Clutter.KEY_Tab,Clutter.KEY_ISO_Left_Tab,Clutter.KEY_Up,Clutter.KEY_Down].includes(k))return Clutter.EVENT_PROPAGATE;
                const rows=this._rows,index=rows.indexOf(global.stage.get_key_focus()),back=k===Clutter.KEY_Up||k===Clutter.KEY_ISO_Left_Tab||(k===Clutter.KEY_Tab&&Boolean(event.get_state()&Clutter.ModifierType.SHIFT_MASK));
                const next=rows[(index<0?0:(index+(back?-1:1)+rows.length)%rows.length)];
                next?.grab_key_focus();if(next&&list.contains(next))ensureActorVisibleInScrollView(scroll,next);
                return Clutter.EVENT_STOP;
            });
            return true;
        }catch(e){this.close();console.warn('[Elvora Folders] '+e.message);return false;}
    }
    _row(parent,title,icon,activate,compact=false){
        const b=new St.Button({can_focus:true,x_expand:true,style_class:compact?'elvora-folder-action':'elvora-folder-item',accessible_name:title});
        const row=new St.BoxLayout({style_class:'elvora-folder-row'});
        row.add_child(new St.Icon({icon_name:icon,icon_size:18,y_align:Clutter.ActorAlign.CENTER}));
        const text=new St.Label({text:title,x_expand:true,y_align:Clutter.ActorAlign.CENTER});text.clutter_text.ellipsize=Pango.EllipsizeMode.END;row.add_child(text);b.set_child(row);
        b.connect('clicked',()=>{this.close();try{activate();}catch(e){console.warn('[Elvora Folders] '+e.message);}});
        parent.add_child(b);this._rows.push(b);
    }
    _load(folder,list,status){
        const cancel=new Gio.Cancellable();this._cancel=cancel;
        const current=()=>this._cancel===cancel&&!cancel.is_cancelled()&&Boolean(this.actor);
        const finish=(entries,message)=>{
            if(!current())return;
            if(!entries.length){status.text=message;return;}status.destroy();
            for(const e of entries)this._row(list,e.display,e.directory?'folder-symbolic':'text-x-generic-symbolic',()=>this.owner._launch(folder.get_child(e.name)));
        };
        folder.enumerate_children_async('standard::name,standard::display-name,standard::type,standard::is-hidden,time::modified',Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS,GLib.PRIORITY_DEFAULT,cancel,(file,res)=>{
            let en;try{en=file.enumerate_children_finish(res);}catch(_){finish([],'Folder unavailable');return;}
            if(!current()){en.close_async(GLib.PRIORITY_DEFAULT,null,null);return;}
            en.next_files_async(128,GLib.PRIORITY_DEFAULT,cancel,(source,result)=>{
                try{const entries=source.next_files_finish(result).map(info=>({name:info.get_name(),display:info.get_display_name(),hidden:info.get_is_hidden(),directory:info.get_file_type()===Gio.FileType.DIRECTORY,modified:Number(info.get_attribute_uint64('time::modified'))}));
                    finish(folderEntries(entries),'No visible items');
                }catch(_){finish([],'Folder unavailable');}finally{source.close_async(GLib.PRIORITY_DEFAULT,null,null);}
            });
        });
    }
    _finishClosing(){
        const closing=this._closing;this._closing=null;
        if(!closing)return;
        if(closing.timer)GLib.source_remove(closing.timer);
        closing.surface.destroy();Main.layoutManager.removeChrome(closing.root);closing.root.destroy();
    }
    close(restoreFocus=false,animate=false){
        this._finishClosing();
        if(this._reveal){GLib.source_remove(this._reveal);this._reveal=0;}
        this._cancel?.cancel();this._cancel=null;
        if(this._failure){GLib.source_remove(this._failure);this._failure=0;}
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        const anchor=this.anchor,actor=this.actor;this.anchor=this.actor=null;this._rows=[];this._focus=false;
        if(actor){if(global.stage.get_key_focus()&&actor.contains(global.stage.get_key_focus()))global.stage.set_key_focus(null);if(this._chrome)Main.layoutManager.untrackChrome(actor);actor.destroy();}
        this._chrome=false;
        const surface=this._surface,root=this._root;this._surface=this._root=null;
        if(animate&&surface&&root&&this.owner._motionEnabled()){
            const closing={surface,root,timer:0};this._closing=closing;
            surface.close();
            closing.timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,450,()=>{
                closing.timer=0;if(this._closing===closing)this._finishClosing();return GLib.SOURCE_REMOVE;
            });
        }else{surface?.destroy();if(root){Main.layoutManager.removeChrome(root);root.destroy();}}
        if(restoreFocus&&anchor?.mapped)anchor.grab_key_focus();
    }
}
