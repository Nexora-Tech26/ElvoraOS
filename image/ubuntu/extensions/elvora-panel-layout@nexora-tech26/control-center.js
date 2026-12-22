import Clutter from 'gi://Clutter';
import St from 'gi://St';
import Shell from 'gi://Shell';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {AttachedPanel} from './attached-panel.js';
import {controlSpec,controlLayout} from './control-layout.mjs';
import {ControlBackend} from './control-backend.js';
import {ShapeSurface} from './shape-surface.js';
import {parseColor} from './motion.mjs';

export class ControlCenter {
    constructor(root,geometry,color,onFailure,onOpen=()=>{},onNative=()=>{}){
        this.layout=controlLayout(geometry);
        if(!this.layout)throw new Error('Control Center does not fit');
        this._root=root;this._onOpen=onOpen;this._onNative=onNative;this._onFailure=onFailure;
        this._button=this._panel=this._content=this._backend=null;
        this._capture=0;this._open=false;this._tiles=new Map();this._focusables=[];this._focusOnReveal=false;
        try{
            const b=this.layout.button;
            this._button=new St.Button({style_class:'elvora-control-trigger',can_focus:true,reactive:true,
                accessible_name:'Control Center'});
            this._button.set_child(new St.Icon({icon_name:'emblem-system-symbolic',icon_size:22}));
            this._button.set_position(b.x,b.y);this._button.set_size(b.width,b.height);
            root.add_child(this._button);
            this._button.connect('clicked',()=>{
                try{if(this._open)this.close();else this.open();}
                catch(error){this.close(true);console.warn('[Elvora Control] Native quick settings retained: '+error.message);this._native();}
            });
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                if(!this._content)return;
                const visible=this._open&&p>=.88;
                this._content.visible=visible;
                if(visible){
                    this._content.opacity=Math.round(255*Math.min(1,(p-.88)/.12));
                    if(this._focusOnReveal){this._focusOnReveal=false;this._focusables.find(b=>b.can_focus)?.grab_key_focus();}
                }
            });
            this._buildContent();this.setColor(color);
        }catch(error){this.destroy();throw error;}
    }
    _native(){
        const menu=Main.panel?.statusArea?.quickSettings?.menu;
        if(menu)this.close(true);
        this._onNative();menu?.open();
    }
    _launch(id){
        const app=Shell.AppSystem.get_default().lookup_app(id);
        this.close(true);
        if(app)app.activate();
        else this._native();
    }
    _row(){
        const box=new St.BoxLayout({style_class:'elvora-control-row',x_expand:true});
        this._content.add_child(box);return box;
    }
    _tile(row,key,title,icon){
        const button=new St.Button({style_class:'elvora-control-tile'+(key==='bluetooth'?' elvora-control-alternate':''),can_focus:false,reactive:false,
            x_expand:true,height:68,accessible_name:title});
        const layout=new St.BoxLayout({style_class:'elvora-control-tile-inner',x_expand:true});
        const holder=new St.Widget({layout_manager:new Clutter.BinLayout(),y_align:Clutter.ActorAlign.CENTER,reactive:false});
        holder.set_size(36,36);
        const initial=key==='wifi'?'rest':key==='bluetooth'?'hover':'pressed';
        const shape=new ShapeSurface({component:'iconButton',state:initial,color:key==='wifi'?'#DCC2FF':key==='bluetooth'?'#B9CFEB':'#F3B9C9'});
        shape.actor.set({x_expand:true,y_expand:true});holder.add_child(shape.actor);
        const glyph=new St.Icon({icon_name:icon,icon_size:19,x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        glyph.set_style('color: #30223C;');holder.add_child(glyph);layout.add_child(holder);
        const syncShape=()=>shape.setState(button.pressed?'pressed':button.checked?'selected':button.hover?'hover':initial);
        for(const signal of ['notify::pressed','notify::checked','notify::hover'])button.connect(signal,syncShape);
        const labels=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,y_align:Clutter.ActorAlign.CENTER,x_expand:true});
        labels.add_child(new St.Label({text:title,style_class:'elvora-control-label'}));
        const subtitle=new St.Label({text:'Unavailable',style_class:'elvora-control-subtitle'});
        labels.add_child(subtitle);layout.add_child(labels);button.set_child(layout);row.add_child(button);
        this._tiles.set(key,{button,subtitle,title});this._focusables.push(button);
        button.connect('clicked',()=>this._backend?.toggle(key));
    }
    _action(row,title,id){
        const b=new St.Button({label:title,style_class:'elvora-control-action',can_focus:true,reactive:true,x_expand:true});
        b.connect('clicked',()=>id?this._launch(id):this._native());row.add_child(b);this._focusables.push(b);
    }
    _buildContent(){
        const b=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,
            style_class:'elvora-control-content',reactive:true,clip_to_allocation:true,visible:false});
        this._content.set_position(b.x,b.y);this._content.set_size(b.width,b.height);
        this._content.add_child(new St.Label({text:'Control Center',style_class:'elvora-control-heading'}));
        let row=this._row();
        this._tile(row,'wifi','Wi-Fi','network-wireless-symbolic');
        this._tile(row,'bluetooth','Bluetooth','bluetooth-symbolic');
        row=this._row();
        this._tile(row,'dark','Dark mode','weather-clear-night-symbolic');
        this._action(row,'Settings','org.gnome.Settings.desktop');
        row=this._row();
        this._action(row,'Wi-Fi settings','gnome-wifi-panel.desktop');
        this._action(row,'Bluetooth settings','gnome-bluetooth-panel.desktop');
        row=this._row();
        this._action(row,'All quick settings',null);
        this._root.add_child(this._content);
        this._content.connect('key-press-event',(_actor,event)=>{
            const key=event.get_key_symbol();
            if(key!==Clutter.KEY_Tab&&key!==Clutter.KEY_ISO_Left_Tab)return Clutter.EVENT_PROPAGATE;
            const list=this._focusables.filter(b=>b.can_focus);
            if(!list.length)return Clutter.EVENT_PROPAGATE;
            const index=list.indexOf(global.stage.get_key_focus());
            const back=key===Clutter.KEY_ISO_Left_Tab||Boolean(event.get_state()&Clutter.ModifierType.SHIFT_MASK);
            list[(index<0?(back?list.length-1:0):(index+(back?-1:1)+list.length)%list.length)].grab_key_focus();
            return Clutter.EVENT_STOP;
        });
    }
    _sync(){
        if(!this._backend)return;
        for(const [key,{button,subtitle,title}] of this._tiles){
            const state=this._backend.state(key);
            button.checked=state.active;button.reactive=state.interactive;
            button.can_focus=state.interactive;subtitle.text=state.subtitle;
            button.accessible_name=title+', '+state.subtitle;
            if(state.active)button.add_style_class_name('elvora-control-active');
            else button.remove_style_class_name('elvora-control-active');
        }
    }
    open(){
        if(this._open)return;
        this._onOpen();this._open=true;
        this._focusOnReveal=global.stage.get_key_focus()===this._button;
        if(!this._backend)this._backend=new ControlBackend(()=>this._sync());
        this._sync();
        if(!this._panel.show(controlSpec))throw new Error('Control Center surface unavailable');
        this._root.set_child_above_sibling(this._content,null);
        this._button.checked=true;
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                const focused=global.stage.get_key_focus();
                const owns=focused===this._button||(focused&&this._content.contains(focused));
                this.close();if(owns)this._button.grab_key_focus();
                return owns?Clutter.EVENT_STOP:Clutter.EVENT_PROPAGATE;
            }
            if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                const actor=global.stage.get_event_actor(event);
                if(!actor||(actor!==this._button&&actor!==this._content&&!this._button.contains(actor)&&!this._content.contains(actor)))this.close();
            }
            return Clutter.EVENT_PROPAGATE;
        });
    }
    close(immediate=false){
        this._open=false;this._focusOnReveal=false;
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        if(this._content)this._content.visible=false;
        if(this._button)this._button.checked=false;
        if(immediate)this._panel?.reset();else this._panel?.close();
        // Cancel backend work when hidden by lock, overview or hotplug. Ordinary
        // close keeps subscriptions for fast reopening and ongoing user writes.
        if(immediate){this._backend?.destroy();this._backend=null;}
    }
    setColor(color){
        this._panel?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#101010':'#FFFFFF';
        if(ink!==this._ink){this._ink=ink;this._button?.set_style('color: '+ink+';');this._content?.set_style('color: '+ink+';');}
    }
    destroy(){
        this.close(true);this._panel?.destroy();this._panel=null;
        this._content?.destroy();this._content=null;this._button?.destroy();this._button=null;
        this._tiles.clear();
    }
}
