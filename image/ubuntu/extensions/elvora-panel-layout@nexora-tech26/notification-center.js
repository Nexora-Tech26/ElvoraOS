import {smoothScroll} from './smooth-scroll.js';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {AttachedPanel} from './attached-panel.js';
import {notificationLayout,notificationSpec,notificationGroups} from './notification-layout.mjs';
import {parseColor} from './motion.mjs';

export class NotificationCenter {
    constructor(root,geometry,color,onFailure,onOpen=()=>{}){
        this.layout=notificationLayout(geometry);
        if(!this.layout||!Main.messageTray?.getSources)throw new Error('Notification source unavailable');
        this._root=root;this._onOpen=onOpen;this._signals=[];this._sourceSignals=[];
        this._settings=Gio.Settings.new('org.gnome.desktop.notifications');
        try{
            const b=this.layout.button;
            this._button=new St.Button({style_class:'elvora-notification-trigger',can_focus:true,accessible_name:'Notifications'});
            this._button.set_child(new St.Icon({icon_name:'preferences-system-notifications-symbolic',icon_size:22}));
            this._button.set_position(b.x,b.y);this._button.set_size(b.width,b.height);root.add_child(this._button);
            this._button.connect('clicked',()=>{if(this._open)this.close();else this.open();});
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                this._content.visible=Boolean(this._open&&p>=.88);
                this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                if(this._content.visible&&this._focus){this._focus=false;this._dnd.grab_key_focus();}
            });
            this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-notification-content',reactive:true,visible:false,clip_to_allocation:true});
            const c=this.layout.content;this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);root.add_child(this._content);
            const header=new St.BoxLayout({style_class:'elvora-notification-row'});
            header.add_child(new St.Label({text:'Notifications',style_class:'elvora-notification-heading',x_expand:true,y_align:Clutter.ActorAlign.CENTER}));
            this._dnd=this._action(header,'Do not disturb',()=>this._settings.set_boolean('show-banners',!this._settings.get_boolean('show-banners')));
            this._content.add_child(header);
            const scroll=this._scroll=new St.ScrollView({y_expand:true,x_expand:true});smoothScroll(scroll);
            this._list=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-notification-list'});
            scroll.set_child(this._list);this._content.add_child(scroll);
            this._connect(this._signals,this._settings,'changed::show-banners',()=>this._syncDnd());
            for(const signal of ['source-added','source-removed'])this._connect(this._signals,Main.messageTray,signal,()=>this._schedule());
            this._syncDnd();this.setColor(color);
        }catch(e){this.destroy();throw e;}
    }
    _connect(list,obj,event,callback){list.push([obj,obj.connect(event,callback)]);}
    _disconnect(list){for(const [obj,id] of list.splice(0)){try{obj.disconnect(id);}catch(_){}}}
    _action(parent,text,callback){
        const b=new St.Button({label:text,style_class:'elvora-notification-action',can_focus:true});
        b.connect('clicked',callback);parent.add_child(b);return b;
    }
    _label(parent,text,style){
        const l=new St.Label({text:String(text??''),style_class:style,x_expand:true});
        l.clutter_text.ellipsize=Pango.EllipsizeMode.END;parent.add_child(l);return l;
    }
    _syncDnd(){if(this._dnd){const active=!this._settings.get_boolean('show-banners');this._dnd.checked=active;this._dnd.accessible_name='Do not disturb: '+(active?'On':'Off');}}
    _schedule(){
        if(!this._open||this._idle)return;
        this._idle=GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE,()=>{this._idle=0;if(this._open)this._refresh();return GLib.SOURCE_REMOVE;});
    }
    _refresh(){
        const position=this._scroll.vadjustment.value;
        this._disconnect(this._sourceSignals);this._list.destroy_all_children();
        const sources=Main.messageTray.getSources();
        for(const source of sources)for(const signal of ['notification-added','notification-removed'])
            this._connect(this._sourceSignals,source,signal,()=>this._schedule());
        const groups=notificationGroups(sources);
        if(!groups.length)this._label(this._list,'No notifications','elvora-notification-heading');
        for(const {source,items} of groups){
            this._label(this._list,source.title,'elvora-notification-group');
            for(const n of items){
                const card=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-notification-card'});
                this._list.add_child(card);
                this._label(card,n.title,'elvora-notification-title');
                if(n.body)this._label(card,n.body,'elvora-notification-body');
                const row=new St.BoxLayout({style_class:'elvora-notification-row'});card.add_child(row);
                this._action(row,'Open',()=>{this.close();n.activate();});
                this._action(row,'Dismiss',()=>n.destroy());
                for(const a of n.actions??[])this._action(row,a.label,()=>{this.close();a.activate();});
                this._connect(this._sourceSignals,n,'notify',()=>this._schedule());
            }
        }
        if(this._scrollRestore)GLib.source_remove(this._scrollRestore);
        this._scrollRestore=GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE,()=>{this._scrollRestore=0;if(this._open){const a=this._scroll.vadjustment;a.value=Math.max(a.lower,Math.min(position,a.upper-a.page_size));}return GLib.SOURCE_REMOVE;});
    }
    open(){
        if(this._open)return;
        this._onOpen();this._open=true;this._focus=global.stage.get_key_focus()===this._button;
        this._refresh();
        if(!this._panel.show(notificationSpec)){this.close(true);return;}
        this._root.set_child_above_sibling(this._content,null);this._button.checked=true;
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){this.close();this._button.grab_key_focus();return Clutter.EVENT_STOP;}
            if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                const target=global.stage.get_event_actor(event);
                if(!target||(!this._content.contains(target)&&!this._button.contains(target)&&target!==this._button&&target!==this._content))this.close();
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    close(immediate=false){
        this._open=false;this._focus=false;
        if(this._idle){GLib.source_remove(this._idle);this._idle=0;}
        if(this._scrollRestore){GLib.source_remove(this._scrollRestore);this._scrollRestore=0;}
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        this._disconnect(this._sourceSignals);
        if(this._content)this._content.visible=false;
        this._list?.destroy_all_children();
        if(this._button)this._button.checked=false;
        if(immediate)this._panel?.reset();else this._panel?.close();
    }
    setColor(color){
        this._panel?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#101010':'#FFFFFF';
        this._button?.set_style('color: '+ink+';');this._content?.set_style('color: '+ink+';');
    }
    destroy(){this.close(true);this._disconnect(this._signals);this._panel?.destroy();this._content?.destroy();this._button?.destroy();}
}
