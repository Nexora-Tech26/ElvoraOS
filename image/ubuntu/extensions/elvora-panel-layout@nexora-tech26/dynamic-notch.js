import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {AttachedPanel} from './attached-panel.js';
import {notchLayout,insideNotch,formatRemaining,selectPlayer,mediaCapabilities,NOTCH_TABS} from './notch-layout.mjs';
import {parseColor} from './motion.mjs';

export class DynamicNotch{
    constructor(root,geometry,color,monitor,timer,onFailure,onOpen=()=>{}){
        this.layout=notchLayout(geometry);if(!this.layout)throw new Error('Notch does not fit');
        this._root=root;this._timer=timer;this._onOpen=onOpen;this._onFailure=onFailure;this._tab='Clock';this._tabButtons=new Map();
        try{
            this._button=new St.Button({style_class:'elvora-notch-trigger',can_focus:true,track_hover:true,visible:false,accessible_name:'Elvora Dynamic Notch'});
            this._handle=new St.Label({text:'⌄'});this._button.set_child(this._handle);this.updateMonitor(monitor);
            Main.layoutManager.addChrome(this._button,{affectsStruts:false,trackFullscreen:false});
            this._button.connect('enter-event',()=>{if(this._active&&!this._open&&!this._hoverSource)this._hoverSource=GLib.timeout_add(GLib.PRIORITY_DEFAULT,180,()=>{this._hoverSource=0;try{if(this._button.hover)this.open(false);}catch(e){this._fail(e);}return GLib.SOURCE_REMOVE;});return Clutter.EVENT_PROPAGATE;});
            this._button.connect('leave-event',()=>{this._cancelHover();return Clutter.EVENT_PROPAGATE;});
            this._button.connect('clicked',()=>{try{if(this._open){if(this._pinned)this.close();else{this._pinned=true;if(this._content.visible)this._tabButtons.get(this._tab)?.grab_key_focus();else this._focus=true;}}else this.open(true);}catch(e){this._fail(e);}});
            this._panel=new AttachedPanel(root,geometry,color,onFailure,p=>{
                this._content.visible=Boolean(this._open&&p>=.88);
                this._content.opacity=Math.round(255*Math.max(0,Math.min(1,(p-.88)/.12)));
                if(this._content.visible&&this._focus){this._focus=false;this._tabButtons.get(this._tab)?.grab_key_focus();}
            });
            this._build();this.setColor(color);
            this._unsubscribe=timer.subscribe(()=>this._updateTimer());this._updateTimer();
        }catch(e){this.destroy();throw e;}
    }
    updateMonitor(m){this._monitor=m;const b=this.layout.button;this._button?.set_position(m.x+b.x,m.y+b.y);this._button?.set_size(b.width,b.height);}
    sync(visible){this._active=Boolean(visible);if(!visible)this.close(true);this._button.visible=this._active;}
    _cancelHover(){if(this._hoverSource){GLib.source_remove(this._hoverSource);this._hoverSource=0;}}
    _fail(e){console.warn('[Elvora Notch] '+e.message);this.close(true);this._onFailure(e);}
    _label(parent,text,style='elvora-notch-label'){
        const l=new St.Label({text,style_class:style,x_expand:true});l.clutter_text.ellipsize=Pango.EllipsizeMode.END;parent.add_child(l);return l;
    }
    _row(parent){const r=new St.BoxLayout({style_class:'elvora-notch-row'});parent.add_child(r);return r;}
    _action(parent,text,callback){
        const b=new St.Button({label:text,can_focus:true,x_expand:true,style_class:'elvora-notch-action',accessible_name:text});
        b.connect('clicked',()=>{try{callback();}catch(e){console.warn('[Elvora Notch] '+e.message);}});parent.add_child(b);return b;
    }
    _enabled(b,v){b.reactive=b.can_focus=Boolean(v);b.opacity=v?255:125;}
    _build(){
        const c=this.layout.content;
        this._content=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-notch-content',reactive:true,visible:false,clip_to_allocation:true});
        this._content.set_position(c.x,c.y);this._content.set_size(c.width,c.height);this._root.add_child(this._content);
        const tabs=this._row(this._content);
        for(const tab of NOTCH_TABS)this._tabButtons.set(tab,this._action(tabs,tab,()=>this._setTab(tab)));
        this._scroll=new St.ScrollView({x_expand:true,y_expand:true});this._content.add_child(this._scroll);
        this._body=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-notch-content'});this._scroll.set_child(this._body);
    }
    _setTab(tab){
        this._disconnectClipboard();this._tab=tab;this._body.destroy_all_children();this._scroll.vadjustment.value=0;
        this._time=this._timerLabel=this._timerToggle=this._timerActivity=this._mediaTitle=this._mediaArtist=this._mediaStatus=null;
        this._presetButtons=[];this._mediaButtons=[];this._clipSignature=null;this._clipProvider=null;
        for(const [name,b] of this._tabButtons)b.checked=name===tab;
        if(tab==='Clock'){
            this._time=this._label(this._body,'','elvora-notch-time');
            this._date=this._label(this._body,'');
            this._label(this._body,'Timer','elvora-notch-heading');
            this._timerLabel=this._label(this._body,'','elvora-notch-time');
            const presets=this._row(this._body);
            for(const n of [1,5,10,25])this._presetButtons.push(this._action(presets,n+' min',()=>this._timer.setMinutes(n)));
            const buttons=this._row(this._body);
            this._timerToggle=this._action(buttons,'Start',()=>this._timer.toggle());this._action(buttons,'Reset',()=>this._timer.reset());
            this._updateClock();this._updateTimer();
        }else if(tab==='Clipboard')this._refreshClipboard();
        else if(tab==='Media'){
            this._mediaTitle=this._label(this._body,'No media playing','elvora-notch-heading');
            this._mediaArtist=this._label(this._body,'');this._mediaStatus=this._label(this._body,'');
            const row=this._row(this._body);
            this._mediaButtons=[this._action(row,'Previous',()=>this._mediaAction('previous')),this._action(row,'Play / Pause',()=>this._mediaAction('playPause')),this._action(row,'Next',()=>this._mediaAction('next'))];
            this._refreshMedia();
        }else{
            this._label(this._body,'Current activities','elvora-notch-heading');
            this._timerActivity=this._label(this._body,'');
            this._action(this._body,'Open timer',()=>this._setTab('Clock'));
            this._activityMedia=this._label(this._body,'');
            this._action(this._body,'Open media controls',()=>this._setTab('Media'));
            this._updateTimer();this._refreshMedia();
        }
    }
    _updateClock(){
        if(this._tab!=='Clock'||!this._time)return;
        const now=GLib.DateTime.new_now_local();this._time.text=now.format('%H:%M:%S');this._date.text=now.format('%A, %d %B %Y');
    }
    _updateTimer(){
        const m=this._timer.model,remaining=formatRemaining(m.remaining);
        if(this._handle)this._handle.text=m.state==='running'||m.state==='paused'?remaining:'⌄';
        if(!this._open)return;
        if(this._timerLabel){this._timerLabel.text=remaining;this._timerToggle.label=m.state==='running'?'Pause':m.state==='paused'?'Resume':'Start';}
        for(const b of this._presetButtons??[])this._enabled(b,m.state!=='running'&&m.state!=='paused');
        if(this._timerActivity)this._timerActivity.text=m.state==='idle'?'No running timer':'Timer · '+remaining+' · '+m.state;
    }
    _clipboard(){
        return Object.values(Main.panel?.statusArea??{}).find(b=>typeof b.elvoraNotchSnapshot==='function'&&typeof b.elvoraNotchSelect==='function')??null;
    }
    _disconnectClipboard(){
        if(this._clipSettings&&this._clipSettingsId){try{this._clipSettings.disconnect(this._clipSettingsId);}catch(_){}}
        this._clipSettings=null;this._clipSettingsId=0;
    }
    _refreshClipboard(){
        // Only read provider previews after the user deliberately opens this tab.
        if(!this._open||this._tab!=='Clipboard')return;
        const provider=this._clipboard();
        if(provider!==this._clipProvider){
            this._disconnectClipboard();
            this._clipSettings=provider?.settings??null;
            if(this._clipSettings)this._clipSettingsId=this._clipSettings.connect('changed::private-mode',()=>{try{this._refreshClipboard();}catch(e){this._fail(e);}});
        }
        const snapshot=provider?.elvoraNotchSnapshot();
        const entries=snapshot?.privateMode?[]:snapshot?.entries??[];
        const signature=JSON.stringify([snapshot?.privateMode,snapshot?.ready,entries.map(e=>[e.id,e.preview,e.favorite])]);
        if(provider===this._clipProvider&&signature===this._clipSignature)return;
        this._clipProvider=provider;this._clipSignature=signature;this._body.destroy_all_children();
        this._label(this._body,'Clipboard history','elvora-notch-heading');
        if(!provider||!snapshot?.ready)this._label(this._body,'Clipboard history unavailable');
        else if(snapshot.privateMode)this._label(this._body,'Private mode is on. History is hidden.');
        else if(!entries.length)this._label(this._body,'No copied text yet');
        else for(const entry of entries){
            const b=this._action(this._body,(entry.favorite?'★ ':'')+entry.preview,()=>{
                if(this._clipboard()===provider&&provider.elvoraNotchSelect(entry.token))this.close(true);
                else this._refreshClipboard();
            });
            const label=b.get_child();if(label?.clutter_text)label.clutter_text.ellipsize=Pango.EllipsizeMode.END;
        }
        this._label(this._body,'Full history: Super + Shift + V');
    }
    _players(){
        // GNOME Shell 50's existing MPRIS source, owned by DateMenu. Never
        // instantiate a second bus watcher or destroy a shared source.
        return Main.panel?.statusArea?.dateMenu?._messageList?._messageView?._mediaSource?.players??[];
    }
    _refreshMedia(){
        const p=selectPlayer(this._players()),caps=mediaCapabilities(p);
        this._player=p;
        if(this._tab==='Media'&&this._mediaTitle){
            this._mediaTitle.text=p?.trackTitle||'No media playing';
            this._mediaArtist.text=p?.trackArtists?.join(', ')??'';
            this._mediaStatus.text=p?p.status??'':'Open an MPRIS-compatible player';
            const [prev,play,next]=this._mediaButtons;
            this._enabled(prev,caps.previous);this._enabled(play,caps.play);this._enabled(next,caps.next);
            play.label=p?.status==='Playing'?'Pause':'Play';
        }
        if(this._tab==='Activity'&&this._activityMedia)this._activityMedia.text=p?'Media · '+(p.trackTitle||'Unknown title'):'No media activity';
    }
    _mediaAction(action){
        const p=this._player;if(!p||!this._players().includes(p))return;
        const caps=mediaCapabilities(p),key={previous:'previous',playPause:'play',next:'next'}[action];
        if(caps[key])p[action]();
    }
    _refresh(){
        if(!this._open)return;
        if(this._tab==='Clock')this._updateClock();
        else if(this._tab==='Clipboard')this._refreshClipboard();
        else this._refreshMedia();
    }
    open(pinned){
        if(this._open||!this._active)return;
        this._cancelHover();this._onOpen();this._open=true;this._pinned=pinned;this._focus=pinned;this._outsideSince=null;
        this._setTab('Clock');
        if(!this._panel.show(this.layout.spec))throw new Error('Notch surface unavailable');
        this._root.set_child_above_sibling(this._content,null);this._button.checked=true;
        this._capture=global.stage.connect('captured-event',(_stage,event)=>{
            const type=event.type();
            if(type===Clutter.EventType.KEY_PRESS&&event.get_key_symbol()===Clutter.KEY_Escape){
                const restore=this._pinned;this.close();if(restore)this._button.grab_key_focus();return restore?Clutter.EVENT_STOP:Clutter.EVENT_PROPAGATE;
            }
            if(type===Clutter.EventType.BUTTON_PRESS||type===Clutter.EventType.TOUCH_BEGIN){
                const t=global.stage.get_event_actor(event);
                if(!t||(!this._content.contains(t)&&!this._button.contains(t)&&t!==this._button&&t!==this._content))this.close();
                else if(this._content.contains(t)||t===this._content)this._pinned=true;
            }
            return Clutter.EVENT_PROPAGATE;
        });
        this._pulse=GLib.timeout_add(GLib.PRIORITY_DEFAULT,200,()=>{
            try{
                if(!this._pinned){
                    const [x,y]=global.get_pointer(),inside=insideNotch(this.layout,x-this._monitor.x,y-this._monitor.y),now=GLib.get_monotonic_time()/1000;
                    if(inside)this._outsideSince=null;else this._outsideSince??=now;
                    if(this._outsideSince!==null&&now-this._outsideSince>=350){this._pulse=0;this.close();return GLib.SOURCE_REMOVE;}
                }
                this._refresh();return GLib.SOURCE_CONTINUE;
            }catch(e){this._pulse=0;this._fail(e);return GLib.SOURCE_REMOVE;}
        });
    }
    close(immediate=false){
        this._cancelHover();this._open=false;this._focus=false;this._pinned=false;
        if(this._capture){global.stage.disconnect(this._capture);this._capture=0;}
        if(this._pulse){GLib.source_remove(this._pulse);this._pulse=0;}
        if(this._content){const f=global.stage.get_key_focus();if(f&&this._content.contains(f))global.stage.set_key_focus(null);this._content.hide();}
        // Drop previews and captured entry tokens on every close, including lock.
        this._disconnectClipboard();this._body?.destroy_all_children();this._clipSignature=null;this._clipProvider=null;this._player=null;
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
        this._active=false;this.close(true);this._unsubscribe?.();this._panel?.destroy();this._content?.destroy();
        if(this._button){try{if(this._button.get_parent())Main.layoutManager.removeChrome(this._button);}finally{this._button.destroy();}}
    }
}
