import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {contour,drawContour} from './shapes.mjs';
import {morphIndicator,expressiveShapes} from './part114-motion.mjs';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class ElvoraGreeter extends Extension {
    enable() {
        if (!Main.sessionMode.isGreeter)
            return;
        this._weekKey=null;
        this._cancel = new Gio.Cancellable();
        this._proxies = [];
        this._box = new St.BoxLayout({style_class:'elvora-greeter-widget',
            reactive:false,can_focus:false,opacity:0});
        try{this._box.add_effect_with_name('login-frost',new Shell.BlurEffect({mode:Shell.BlurMode.BACKGROUND,radius:12,brightness:1}));}catch(_){}
        this._clock=new St.Label({style_class:'elvora-greeter-clock',x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        this._date=new St.Label({style_class:'elvora-greeter-date',x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        this._networkLabel=new St.Label({style_class:'elvora-greeter-status',x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        this._powerLabel=new St.Label({style_class:'elvora-greeter-status',x_align:Clutter.ActorAlign.CENTER,y_align:Clutter.ActorAlign.CENTER});
        this._clockTile=this._tile(this._clock,'blossom',186,130,[.34,.24,.46]);
        this._dateTile=this._tile(this._date,'asymmetric',220,43,[.24,.31,.43]);
        this._networkTile=this._tile(this._networkLabel,'softDiamond',105,44,[.41,.27,.39]);
        this._powerTile=this._tile(this._powerLabel,'capsule',108,44,[.36,.27,.49]);
        const column=new St.BoxLayout({orientation:Clutter.Orientation.VERTICAL,style_class:'elvora-greeter-column'});
        column.add_child(this._dateTile);
        // Calendar is date-only; no account, event, notification or clipboard
        // access before authentication.
        this._week=new St.BoxLayout({style_class:'elvora-greeter-week'});
        this._week.set_size(220,36);
        this._weekDays=Array.from({length:7},()=>new St.Label({style_class:'elvora-greeter-day',x_expand:true,y_align:Clutter.ActorAlign.CENTER}));
        for(const day of this._weekDays)this._week.add_child(day);
        column.add_child(this._week);
        const row=new St.BoxLayout({style_class:'elvora-greeter-connected'});
        row.add_child(this._networkTile);row.add_child(this._powerTile);column.add_child(row);
        this._box.add_child(this._clockTile);this._box.add_child(column);
        this._box.set_width(424);
        this._busyArea=new St.DrawingArea({reactive:false,can_focus:false,visible:false});
        this._busyArea.connect('repaint',()=>this._paintBusy());
        Main.layoutManager.addChrome(this._busyArea,{affectsInputRegion:false});
        this._busyTimer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,40,()=>{this._syncBusy();return GLib.SOURCE_CONTINUE;});
        Main.layoutManager.addChrome(this._box, {affectsInputRegion: false});
        this._position();
        this._monitors = Main.layoutManager.connect('monitors-changed', () => this._position());
        this._tick();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            this._tick();
            return GLib.SOURCE_CONTINUE;
        });
        this._watch('org.freedesktop.UPower', '/org/freedesktop/UPower/devices/DisplayDevice',
            'org.freedesktop.UPower.Device', '_power');
        this._watch('org.freedesktop.NetworkManager', '/org/freedesktop/NetworkManager',
            'org.freedesktop.NetworkManager', '_network');
        if (St.Settings.get().enable_animations)
            this._box.ease({opacity: 255, duration: 240, mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
        else
            this._box.opacity = 255;
        console.log('ELVORA_GDM_WIDGETS_READY');
        console.log('ELVORA_GREETER_READY_US='+GLib.get_monotonic_time());
    }

    _position() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!this._box)
            return;
        // Never place the decorative widget over the native authentication form
        // on small displays. The native panel indicators remain available.
        if (!monitor || monitor.height < 720 || monitor.width < 640) {
            this._box.hide();
            return;
        }
        this._box.set_position(Math.round(monitor.x + (monitor.width - 424) / 2),
            Math.round(monitor.y + Math.min(72, monitor.height * 0.075)));
        this._box.show();
    }

    _tile(label,shape,width,height,color){
        const tile=new St.Widget({layout_manager:new Clutter.BinLayout(),reactive:false});
        tile.set_size(width,height);
        const area=new St.DrawingArea({reactive:false,can_focus:false,x_expand:true,y_expand:true});
        area.connect('repaint',()=>{
            const [w,h]=area.get_surface_size();if(w<=0||h<=0)return;
            const cr=area.get_context();
            try{drawContour(cr,contour(shape,w,h));cr.setSourceRGBA(...color,.86);cr.fill();}
            finally{cr.$dispose();}
        });
        tile.add_child(area);tile.add_child(label);return tile;
    }

    _findSpinner(){
        // GNOME private greeter actor: optional, fail closed to native spinner.
        const dialog=Main.screenShield?._dialog??Main.loginDialog;
        const spinner=dialog?._authPrompt?._spinner;
        return spinner?.actor??spinner??null;
    }
    _syncBusy(){
        try{
            const spinner=this._findSpinner();
            if(!spinner?.mapped||!spinner.visible||spinner.opacity===0||!St.Settings.get().enable_animations){
                this._busyArea?.hide();return;
            }
            const [x,y]=spinner.get_transformed_position(),[w,h]=spinner.get_transformed_size();
            if(w<8||h<8||w>80||h>80){this._busyArea.hide();return;}
            this._busyArea.set_position(x,y);this._busyArea.set_size(w,h);
            this._busyArea.show();this._busyArea.queue_repaint();
        }catch(_){this._busyArea?.hide();}
    }
    _paintBusy(){
        const area=this._busyArea;if(!area?.visible)return;
        const [w,h]=area.get_surface_size();if(w<=0||h<=0)return;
        const time=GLib.get_monotonic_time()/1000,cycle=Math.floor(time/750);
        const points=morphIndicator(time/750,expressiveShapes[cycle%expressiveShapes.length]);
        const scale=Math.min(w,h)*(.14+.28*Math.sin(Math.PI*((time/750)%1)));
        const cr=area.get_context();
        try{
            // Decorative overlay only: never replace password masking or PAM.
            cr.setSourceRGBA(.12,.09,.16,1);cr.rectangle(0,0,w,h);cr.fill();
            drawContour(cr,points.map(([x,y])=>[w/2+(x-1)*scale,h/2+(y-1)*scale]));
            cr.setSourceRGBA(.86,.76,1,1);cr.fill();
        }finally{cr.$dispose();}
    }

    _tick() {
        if (!this._box)
            return;
        const now = GLib.DateTime.new_now_local();
        this._clock.text = now.format('%H:%M');
        this._date.text = now.format('%A, %d %B');
        const dateKey=now.format('%Y-%m-%d');
        if(dateKey!==this._weekKey){
            this._weekKey=dateKey;
            const today=now.get_day_of_week()-1;
            for(const [index,day] of this._weekDays.entries()){
                day.text=now.add_days(index-today).format('%d');
                day.set_style_class_name('elvora-greeter-day'+(index===today?' elvora-greeter-today':''));
            }
        }
        this._updateStatus();
    }

    _watch(name, path, iface, field) {
        const cancellable = this._cancel;
        Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.DO_NOT_AUTO_START,
            null, name, path, iface, cancellable, (_source, result) => {
                let proxy;
                try {
                    proxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (_error) {
                    return;
                }
                if (!this._box || this._cancel !== cancellable)
                    return;
                this[field] = proxy;
                const signal = proxy.connect('g-properties-changed', () => this._updateStatus());
                this._proxies.push([proxy, signal]);
                this._updateStatus();
            });
    }

    _value(proxy, key) {
        return proxy?.get_cached_property(key)?.deepUnpack();
    }

    _updateStatus() {
        if(!this._networkLabel)return;
        const state=this._value(this._network,'State');
        const type=this._value(this._network,'PrimaryConnectionType');
        this._networkLabel.text=state>=50?(type==='802-11-wireless'?'Wi-Fi':type==='802-3-ethernet'?'Ethernet':'Connected'):(state===40?'Connecting':'Offline');
        this._networkTile.visible=typeof state==='number';
        const percentage=this._value(this._power,'Percentage');
        const present=this._value(this._power,'IsPresent')===true&&this._value(this._power,'Type')===2&&Number.isFinite(percentage);
        this._powerLabel.text=present?(this._value(this._power,'State')===1?'⚡ ':'')+Math.round(Math.max(0,Math.min(100,percentage)))+'%':'';
        this._powerTile.visible=present;
    }

    disable() {
        this._cancel?.cancel();
        if(this._busyTimer)GLib.source_remove(this._busyTimer);this._busyTimer=0;
        if(this._busyArea){Main.layoutManager.removeChrome(this._busyArea);this._busyArea.destroy();this._busyArea=null;}
        this._cancel = null;
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
        if (this._monitors)
            Main.layoutManager.disconnect(this._monitors);
        this._monitors = 0;
        for (const [proxy, signal] of this._proxies ?? [])
            proxy.disconnect(signal);
        this._proxies = [];
        this._power = this._network = null;
        if (this._box) {
            this._box.remove_all_transitions();
            Main.layoutManager.removeChrome(this._box);
            this._box.destroy();
        }
        this._box = this._clock = this._date = this._status = null;
    }
}
