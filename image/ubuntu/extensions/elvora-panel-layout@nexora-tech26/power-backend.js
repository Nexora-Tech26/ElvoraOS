import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as SystemActions from 'resource:///org/gnome/shell/misc/systemActions.js';
import {batteryState,profileState,SESSION_ACTIONS} from './power-layout.mjs';

const BAT_BUS='org.freedesktop.UPower',BAT_PATH='/org/freedesktop/UPower/devices/DisplayDevice',BAT_IFACE='org.freedesktop.UPower.Device';
const PPD_BUS='org.freedesktop.UPower.PowerProfiles',PPD_PATH='/org/freedesktop/UPower/PowerProfiles';
export class PowerBackend {
    constructor(changed){
        this._changed=changed;this._signals=[];this._cancel=new Gio.Cancellable();this._disposed=false;
        this._battery=null;this._profiles=null;this._busy=false;this.error=null;
        this._actions=SystemActions.getDefault();
        try{
            for(const a of SESSION_ACTIONS)this._connect(this._actions,'notify::'+a.property);
            this._actions.forceUpdate();
            this._proxy('_battery',BAT_BUS,BAT_PATH,BAT_IFACE);
            this._proxy('_profiles',PPD_BUS,PPD_PATH,PPD_BUS);
        }catch(e){this.destroy();throw e;}
    }
    _connect(obj,signal){this._signals.push([obj,obj.connect(signal,()=>this._emit())]);}
    _emit(){if(!this._disposed)this._changed();}
    _proxy(field,bus,path,iface){
        Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM,Gio.DBusProxyFlags.NONE,null,bus,path,iface,this._cancel,
            (_source,result)=>{
                let proxy;
                try{proxy=Gio.DBusProxy.new_for_bus_finish(result);}catch(e){if(!this._disposed)console.warn('[Elvora Power] '+e.message);return;}
                if(this._disposed)return;
                this[field]=proxy;
                this._connect(proxy,'g-properties-changed');this._connect(proxy,'notify::g-name-owner');this._emit();
            });
    }
    _prop(proxy,key){
        if(!proxy?.get_name_owner())return undefined;
        return proxy.get_cached_property(key)?.deep_unpack();
    }
    battery(){return batteryState(this._prop(this._battery,'IsPresent'),this._prop(this._battery,'Percentage'),this._prop(this._battery,'State'));}
    profiles(){return profileState(this._prop(this._profiles,'Profiles'),this._prop(this._profiles,'ActiveProfile'),this._busy);}
    setProfile(id){
        const p=this.profiles().find(p=>p.id===id);
        if(this._disposed||!p?.available||p.active)return false;
        this._busy=true;this.error=null;this._emit();
        const done=e=>{
            if(this._disposed)return;
            this._busy=false;this.error=e?'Unable to change power profile':null;
            if(e)console.warn('[Elvora Power] '+e.message);
            this._emit();
        };
        try{
            Gio.DBus.system.call(PPD_BUS,PPD_PATH,'org.freedesktop.DBus.Properties','Set',
                new GLib.Variant('(ssv)',[PPD_BUS,'ActiveProfile',new GLib.Variant('s',id)]),
                null,Gio.DBusCallFlags.NONE,5000,this._cancel,(source,result)=>{
                    try{source.call_finish(result);}catch(e){done(e);return;}done(null);
                });
        }catch(e){done(e);}
        return true;
    }
    actions(){
        const allowed=Main.sessionMode.hasWindows&&!Main.sessionMode.isLocked&&!Main.sessionMode.isGreeter;
        return SESSION_ACTIONS.map(a=>({...a,available:!this._disposed&&Boolean(allowed&&this._actions?.[a.property.replace(/-([a-z])/g,(_m,c)=>c.toUpperCase())])}));
    }
    activate(id){
        if(!this.actions().some(a=>a.id===id&&a.available))return false;
        // GNOME checks policy and invokes the real native confirmation dialogs.
        try{this._actions.activateAction(id);return true;}
        catch(e){this.error='Action unavailable';console.warn('[Elvora Power] '+e.message);this._emit();return false;}
    }
    destroy(){
        this._disposed=true;this._cancel.cancel();
        for(const [obj,id] of this._signals.splice(0)){try{obj.disconnect(id);}catch(_){}}
        this._battery=this._profiles=this._actions=null;
    }
}
