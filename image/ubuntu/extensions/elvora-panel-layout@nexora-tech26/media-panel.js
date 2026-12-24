import {PlayerControls} from './player-controls.js';
import {smoothScroll} from './smooth-scroll.js';
import Clutter from 'gi://Clutter';
import St from 'gi://St';
import Shell from 'gi://Shell';
import Pango from 'gi://Pango';
import Gio from 'gi://Gio';
import {WaveSlider as Slider} from './wave-slider.js';
import {AttachedPanel} from './attached-panel.js';
import {MediaBackend} from './media-backend.js';
import {mediaLayout} from './media-layout.mjs';
import {parseColor} from './motion.mjs';

export class MediaPanel {
    constructor(root,geometry,color,onFailure,onOpen=()=>{},onNative=()=>{}){
        this.layout=mediaLayout(geometry);if(!this.layout)throw new Error('Media panel does not fit');
        this._root=root;this._onOpen=onOpen;this._onNative=onNative;this._deviceKey=null;
        try{
            const b=this.layout.button;
            this._button=new St.Button({style_class:'elvora-media-trigger',can_focus:true,accessible_name:'Media and Display'});
            this._button.set_child(new St.Icon({icon_name:'audio-volume-medium-symbolic',icon_size:17}));
            this._button.set_position(b.x,b.y);this._button.set_size(b.width,b.height);root.add_child(this._button);
            this._button.connect('clicked',()=>{try{if(this._open)this.close();else this.open();}catch(e){console.warn('[Elvora Media] '+e.message);this._showUnavailable();}});
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                this._content.visible=Boolean(this._open&&p>=.88);
                this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                if(this._content.visible&&this._focus){this._focus=false;(this._volume.can_focus?this._volume:this._settingsButton).grab_key_focus();}
            });
            this._build();this.setColor(color);
            this._panel.prime(this.layout.spec);root.set_child_above_sibling(this._button,null);
        }catch(e){this.destroy();throw e;}
    }
    _action(parent,title,callback){
        const b=new St.Button({label:title,style_class:'elvora-media-action',can_focus:true,x_expand:true});
        b.connect('clicked',callback);parent.add_child(b);return b;
    }
    _row(title,icon,change){
        const block=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-media-card'});
        this._body.add_child(block);
        const row=new St.BoxLayout({style_class:'elvora-media-row'});block.add_child(row);
        row.add_child(new St.Icon({icon_name:icon,icon_size:18}));
        row.add_child(new St.Label({text:title,x_expand:true}));
        const level=new St.Label({text:'Unavailable'});row.add_child(level);
        const slider=new Slider(0);slider.add_style_class_name('elvora-media-slider');slider.accessible_name=title;
        slider.connect('notify::value',()=>{if(!this._syncing&&this._open&&!change(slider.value))this._sync();});
        block.add_child(slider);return [slider,level,block];
    }
    _buildPlayer(){
        this._playerBox=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,
            style_class:'elvora-media-card',visible:false});
        this._body.add_child(this._playerBox);
        this._track=new St.Label({x_expand:true});
        this._track.clutter_text.ellipsize=Pango.EllipsizeMode.END;
        this._playerBox.add_child(this._track);
        const row=new St.BoxLayout({style_class:'elvora-media-row elvora-media-connected'});
        this._playerBox.add_child(row);
        this._transport={};
        for(const [method,title,icon] of [['Previous','Previous track','skip-backward'],
            ['PlayPause','Play','start'],['Next','Next track','skip-forward']]){
            const button=new St.Button({can_focus:true,x_expand:true,accessible_name:title,
                style_class:'elvora-media-action elvora-transport'});
            button.set_child(new St.Icon({icon_name:'media-'+(method==='PlayPause'?'playback-':'')+icon+'-symbolic',icon_size:18}));
            button.connect('clicked',()=>this._player?.action(method));
            this._transport[method]=button;row.add_child(button);
        }
    }
    _showPlayer(state){
        this._playerBox.visible=Boolean(state);
        if(!state)return;
        this._track.text=[state.title,state.artist].filter(Boolean).join(' · ');
        for(const [method,button] of Object.entries(this._transport)){
            button.reactive=button.can_focus=state[method];
            button.opacity=state[method]?255:100;
        }
        const play=this._transport.PlayPause;
        play.checked=state.playing;
        play.accessible_name=state.playing?'Pause':'Play';
        play.get_child().icon_name=state.playing?'media-playback-pause-symbolic':'media-playback-start-symbolic';
    }
    _build(){
        const c=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-media-content',reactive:true,visible:false,clip_to_allocation:true});
        this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);this._root.add_child(this._content);
        if(c.height<455){
            const compact=new St.ScrollView({x_expand:true,y_expand:true,hscrollbar_policy:St.PolicyType.NEVER});
            smoothScroll(compact);
            this._body=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-media-content'});
            compact.set_child(this._body);
            this._content.add_child(compact);
        }else this._body=this._content;
        this._body.add_child(new St.Label({text:'Media & Display',style_class:'elvora-media-heading'}));
        this._buildPlayer();
        [this._volume,this._volumeLabel]=this._row('Volume','audio-volume-high-symbolic',v=>this._backend?.setVolume(v));
        [this._brightness,this._brightnessLabel]=this._row('Brightness','display-brightness-symbolic',v=>this._backend?.setBrightness(v));
        this._mute=this._action(this._body,'Mute',()=>{if(!this._backend?.toggleMute())this._sync();});
        this._body.add_child(new St.Label({text:'Sound output',style_class:'elvora-media-heading-small'}));
        this._devices=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-media-devices'});
        if(c.height<455)this._body.add_child(this._devices);
        else{
            const scroll=new St.ScrollView({x_expand:true,y_expand:true});
            smoothScroll(scroll);
            scroll.set_child(this._devices);this._body.add_child(scroll);
        }
        this._status=new St.Label({style_class:'elvora-media-status',text:'',visible:false});this._body.add_child(this._status);
        const row=new St.BoxLayout({style_class:'elvora-media-row elvora-media-connected'});this._body.add_child(row);
        this._settingsButton=this._action(row,'Sound',()=>this._launch('gnome-sound-panel.desktop'));
        this._action(row,'Display',()=>this._launch('gnome-display-panel.desktop'));
    }
    _showUnavailable(){
        if(this._status){this._status.text='Device controls temporarily unavailable';this._status.show();}
        for(const [slider,label] of [[this._volume,this._volumeLabel],[this._brightness,this._brightnessLabel]]){
            if(slider){slider.reactive=slider.can_focus=false;slider.opacity=125;}
            if(label)label.text='Unavailable';
        }
    }
    _launch(id){
        const app=Shell.AppSystem.get_default().lookup_app(id);
        if(app){this.close(true);app.activate();return;}
        try {Gio.Subprocess.new(['gnome-control-center',id.includes('sound')?'sound':'display'],Gio.SubprocessFlags.NONE);this.close(true);}
        catch(e){this._showUnavailable();console.warn('[Elvora Media] Settings: '+e.message);}
    }
    _sync(){
        if(!this._backend)return;
        const volume=this._backend.volume(),brightness=this._backend.brightness();
        this._syncing=true;
        try{
            for(const [slider,label,s] of [[this._volume,this._volumeLabel,volume],[this._brightness,this._brightnessLabel,brightness]]){
                slider.reactive=slider.can_focus=s.available;slider.value=s.muted?0:s.value;
                label.text=!s.available?'Unavailable':s.muted?'Muted':Math.round(s.value*100)+'%';
                slider.opacity=s.available?255:125;
            }
            this._mute.reactive=this._mute.can_focus=volume.available;this._mute.label=volume.muted?'Unmute':'Mute';this._mute.checked=volume.muted;
            const devices=this._backend.devices();
            const key=JSON.stringify(devices);
            if(key!==this._deviceKey){
                this._deviceKey=key;this._devices.destroy_all_children();
                if(!devices.length)this._devices.add_child(new St.Label({text:'No sound output available'}));
                for(const device of devices){
                    const b=this._action(this._devices,device.name,()=>this._backend?.selectDevice(device.id));
                    b.checked=device.active;b.accessible_name=device.name+(device.active?' (active)':'');
                    const text=b.get_child()?.clutter_text;if(text)text.ellipsize=Pango.EllipsizeMode.END;
                }
            }
        }finally{this._syncing=false;}
    }
    open(){
        if(this._open)return;
        this._onOpen();this._open=true;this._focus=global.stage.get_key_focus()===this._button;
        this._status.hide();
        if(!this._panel.show(this.layout.spec)){this._open=false;throw new Error('Media panel surface unavailable');}
        this._root.set_child_above_sibling(this._content,null);this._root.set_child_above_sibling(this._button,null);
        this._button.checked=true;
        if(this._playerBox){
            this._showPlayer(null);
            try{this._player=new PlayerControls(state=>this._showPlayer(state));}
            catch(e){console.warn('[Elvora Player] '+e.message);}
        }
        // A missing GNOME audio/brightness backend must never replace our panel.
        const refresh=()=>{try{this._sync();}catch(e){this._showUnavailable();console.warn('[Elvora Media] Device refresh: '+e.message);}};
        try{this._backend=new MediaBackend(refresh);refresh();}
        catch(e){this._showUnavailable();console.warn('[Elvora Media] Device backend: '+e.message);}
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
        this._player?.destroy();this._player=null;
        this._backend?.destroy();this._backend=null;this._deviceKey=null;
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
