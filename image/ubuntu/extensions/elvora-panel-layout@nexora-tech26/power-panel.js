import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';
import Shell from 'gi://Shell';
import Pango from 'gi://Pango';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {AttachedPanel} from './attached-panel.js';
import {PowerBackend} from './power-backend.js';
import {powerLayout,POWER_PROFILES,SESSION_ACTIONS,powerIconNames} from './power-layout.mjs';
import {parseColor} from './motion.mjs';

export class PowerPanel {
    constructor(root,geometry,color,onFailure,onOpen=()=>{},onNative=()=>{}){
        this.layout=powerLayout(geometry);if(!this.layout)throw new Error('Power panel does not fit');
        this._root=root;this._onOpen=onOpen;this._onNative=onNative;this._profileItems=new Map();this._actionItems=new Map();
        try{
            const b=this.layout.button;
            this._button=new St.Button({style_class:'elvora-power-trigger',can_focus:true,accessible_name:'Power'});
            this._button.set_child(new St.Icon({icon_name:'system-shutdown-symbolic',icon_size:17}));
            this._button.set_position(b.x,b.y);this._button.set_size(b.width,b.height);root.add_child(this._button);
            this._button.connect('clicked',()=>{try{if(this._open)this.close();else this.open();}catch(e){this.close(true);console.warn('[Elvora Power] Native fallback: '+e.message);this._native();}});
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                this._content.visible=Boolean(this._open&&p>=.88);
                this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                if(this._content.visible&&this._focus){this._focus=false;this._settings.grab_key_focus();}
            });
            this._build();this.setColor(color);
            this._panel.prime(this.layout.spec);root.set_child_above_sibling(this._button,null);
        }catch(e){this.destroy();throw e;}
    }
    _action(parent,title,icon,callback,compact=false,label=title){
        const b=new St.Button({style_class:'elvora-power-action'+(compact?' elvora-power-tile':''),can_focus:true,x_expand:true,accessible_name:title});
        const row=new St.BoxLayout({style_class:'elvora-power-row',orientation:compact?Clutter.Orientation.VERTICAL:Clutter.Orientation.HORIZONTAL,x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        row.add_child(new St.Icon({gicon:Gio.ThemedIcon.new_from_names(powerIconNames(icon)),icon_size:compact?20:18,x_align:Clutter.ActorAlign.CENTER}));
        const text=new St.Label({text:label,y_align:Clutter.ActorAlign.CENTER,x_align:Clutter.ActorAlign.CENTER});
        text.clutter_text.ellipsize=Pango.EllipsizeMode.END;row.add_child(text);
        b.set_child(row);b.connect('clicked',callback);parent.add_child(b);return b;
    }
    _heading(parent,text){parent.add_child(new St.Label({text,style_class:'elvora-power-heading-small'}));}
    _build(){
        const c=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-power-content',reactive:true,visible:false,clip_to_allocation:true});
        this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);this._root.add_child(this._content);
        this._content.add_child(new St.Label({text:'Power',style_class:'elvora-power-heading'}));
        const body=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-power-body',y_expand:true});this._content.add_child(body);
        const battery=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-power-card'});body.add_child(battery);
        const row=new St.BoxLayout({style_class:'elvora-power-row'});battery.add_child(row);
        this._batteryIcon=new St.Icon({icon_name:'battery-symbolic',icon_size:25});row.add_child(this._batteryIcon);
        this._batteryText=new St.Label({text:'Battery unavailable',x_expand:true,y_align:Clutter.ActorAlign.CENTER});row.add_child(this._batteryText);
        this._batteryPercent=new St.Label({text:'',y_align:Clutter.ActorAlign.CENTER});row.add_child(this._batteryPercent);
        this._heading(body,'Power mode');
        const modes=new St.BoxLayout({style_class:'elvora-power-row elvora-power-connected'});body.add_child(modes);
        for(const profile of POWER_PROFILES){
            const b=this._action(modes,profile.label,profile.icon,()=>this._backend?.setProfile(profile.id),true,profile.id==='power-saver'?'Saver':profile.label);
            this._profileItems.set(profile.id,b);
        }
        this._status=new St.Label({text:'',visible:false,style_class:'elvora-power-status'});body.add_child(this._status);
        this._heading(body,'Session');
        for(let i=0;i<SESSION_ACTIONS.length;i+=3){
            const pair=new St.BoxLayout({style_class:'elvora-power-row'});body.add_child(pair);
            for(const a of SESSION_ACTIONS.slice(i,i+3)){
                const b=this._action(pair,a.label,a.icon,()=>{
                    if(this._backend?.activate(a.id))this.close(true);
                },true,a.label.replace('…',''));this._actionItems.set(a.id,b);
            }
        }
        this._settings=this._action(this._content,'Power settings','preferences-system-symbolic',()=>this._launch());
        this._content.connect('key-press-event',(_actor,event)=>{
            const key=event.get_key_symbol();
            if(key!==Clutter.KEY_Tab&&key!==Clutter.KEY_ISO_Left_Tab)return Clutter.EVENT_PROPAGATE;
            const list=[...this._profileItems.values(),...this._actionItems.values(),this._settings].filter(b=>b.can_focus);
            if(!list.length)return Clutter.EVENT_PROPAGATE;
            const index=list.indexOf(global.stage.get_key_focus());
            const back=key===Clutter.KEY_ISO_Left_Tab||Boolean(event.get_state()&Clutter.ModifierType.SHIFT_MASK);
            list[(index<0?(back?list.length-1:0):(index+(back?-1:1)+list.length)%list.length)].grab_key_focus();
            return Clutter.EVENT_STOP;
        });
    }
    _native(){this._onNative();Main.panel?.statusArea?.quickSettings?.menu?.open();}
    _launch(){this.close(true);const app=Shell.AppSystem.get_default().lookup_app('gnome-power-panel.desktop');if(app)app.activate();else this._native();}
    _sync(){
        if(!this._backend)return;
        const bat=this._backend.battery();
        this._batteryIcon.gicon=Gio.ThemedIcon.new_from_names(powerIconNames(bat.icon));this._batteryText.text=bat.label;
        this._batteryPercent.text=bat.available?bat.percentage+'%':'';
        const profiles=this._backend.profiles();
        for(const p of profiles){const b=this._profileItems.get(p.id);b.reactive=b.can_focus=p.available;b.checked=p.active;b.opacity=p.available||p.active?255:125;}
        this._status.text=this._backend.error??(!profiles.some(p=>p.available||p.active)?'Power profiles unavailable':'');
        this._status.visible=Boolean(this._status.text);
        for(const a of this._backend.actions()){const b=this._actionItems.get(a.id);b.reactive=b.can_focus=a.available;b.opacity=a.available?255:125;}
    }
    open(){
        if(this._open)return;
        this._onOpen();this._open=true;this._focus=global.stage.get_key_focus()===this._button;
        this._backend=new PowerBackend(()=>this._sync());this._sync();
        if(!this._panel.show(this.layout.spec))throw new Error('Power panel surface unavailable');
        this._root.set_child_above_sibling(this._content,null);this._root.set_child_above_sibling(this._button,null);
        this._button.checked=true;
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                const focused=global.stage.get_key_focus(),owns=focused===this._button||(focused&&this._content.contains(focused));
                this.close();if(owns)this._button.grab_key_focus();
                return owns?Clutter.EVENT_STOP:Clutter.EVENT_PROPAGATE;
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
        this._backend?.destroy();this._backend=null;
        if(this._content)this._content.visible=false;
        if(this._button)this._button.checked=false;
        if(immediate&&this._panel){
            this._panel.reset();this._panel.prime(this.layout.spec);
            this._root.set_child_above_sibling(this._button,null);
        }else this._panel?.close();
    }
    setColor(color){
        this._panel?.setColor(color);
        const rgb=parseColor(color).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        const ink=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#101010':'#FFFFFF';
        this._button?.set_style('color: '+ink+'; background-color: transparent;');this._content?.set_style('color: '+ink+';');
    }
    destroy(){this.close(true);this._panel?.destroy();this._content?.destroy();this._button?.destroy();}
}
