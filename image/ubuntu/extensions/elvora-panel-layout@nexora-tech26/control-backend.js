import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import NM from 'gi://NM';
import GnomeBluetooth from 'gi://GnomeBluetooth?version=3.0';
import {radioState} from './control-layout.mjs';

const NM_BUS='org.freedesktop.NetworkManager', NM_PATH='/org/freedesktop/NetworkManager';
const BT_BUS='org.gnome.SettingsDaemon.Rfkill', BT_PATH='/org/gnome/SettingsDaemon/Rfkill';

// Independent read-only subscriptions; writes use the services' normal D-Bus
// permission checks. Never execute commands as root or simulate an on/off state.
export class ControlBackend {
    constructor(changed){
        this._changed=changed;this._signals=[];this._cancel=new Gio.Cancellable();
        this._busy={};this._errors={};this._disposed=false;this._nm=null;this._bt=null;this._rfkill=null;
        this._settings=Gio.Settings.new('org.gnome.desktop.interface');
        this._connect(this._settings,'changed::color-scheme');
        this._connect(this._settings,'writable-changed::color-scheme');
        this._initNetwork();this._initBluetooth();
    }
    _connect(object,signal){
        this._signals.push([object,object.connect(signal,()=>this._emit())]);
    }
    _emit(){if(!this._disposed)this._changed();}
    async _initNetwork(){
        try{
            // GNOME Shell 50 promisifies NM.Client.new_async in status/network.js.
            const client=await NM.Client.new_async(this._cancel);
            if(this._disposed)return;
            this._nm=client;
            for(const name of ['notify::nm-running','notify::wireless-enabled','notify::wireless-hardware-enabled','device-added','device-removed'])
                this._connect(client,name);
        }catch(error){if(!this._disposed)console.warn('[Elvora Control] NM: '+error.message);}
        this._emit();
    }
    _initBluetooth(){
        try{
            this._bt=new GnomeBluetooth.Client();
            for(const name of ['notify::default-adapter','notify::default-adapter-powered','notify::default-adapter-state'])
                this._connect(this._bt,name);
            Gio.DBusProxy.new_for_bus(Gio.BusType.SESSION,Gio.DBusProxyFlags.NONE,null,BT_BUS,BT_PATH,BT_BUS,this._cancel,
                (_source,result)=>{
                    try{
                        const proxy=Gio.DBusProxy.new_for_bus_finish(result);
                        if(this._disposed)return;
                        this._rfkill=proxy;this._connect(proxy,'g-properties-changed');this._connect(proxy,'notify::g-name-owner');
                    }catch(error){if(!this._disposed)console.warn('[Elvora Control] Bluetooth: '+error.message);}
                    this._emit();
                });
        }catch(error){if(!this._disposed)console.warn('[Elvora Control] Bluetooth: '+error.message);}
    }
    _btProperty(name){
        if(!this._rfkill?.get_name_owner())return undefined;
        return this._rfkill.get_cached_property(name)?.deep_unpack();
    }
    state(key){
        let data;
        if(key==='wifi'){
            const n=this._nm;
            const available=Boolean(n?.nm_running&&n.get_devices().some(d=>d.get_device_type()===NM.DeviceType.WIFI));
            data={available,blocked:available?!n.wireless_hardware_enabled:undefined,active:n?.wireless_enabled};
        }else if(key==='bluetooth'){
            const blocked=this._btProperty('BluetoothHardwareAirplaneMode');
            data={available:this._btProperty('BluetoothHasAirplaneMode')===true&&Boolean(this._bt),
                blocked,active:this._bt?.default_adapter_powered};
        }else{
            data={available:true,blocked:!this._settings.is_writable('color-scheme'),
                active:this._settings.get_string('color-scheme')==='prefer-dark'};
        }
        const state=radioState({...data,busy:this._busy[key],error:this._errors[key]});
        if(key==='dark'&&data.blocked)state.subtitle='Managed by policy';
        return state;
    }
    _setProperty(connection,bus,path,iface,property,value,done){
        connection.call(bus,path,'org.freedesktop.DBus.Properties','Set',
            new GLib.Variant('(ssv)',[iface,property,new GLib.Variant('b',value)]),
            null,Gio.DBusCallFlags.NONE,5000,this._cancel,(source,result)=>{
                let error=null;
                try{source.call_finish(result);}catch(e){error=e;}
                if(!this._disposed)done(error);
            });
    }
    toggle(key){
        if(this._disposed||!['wifi','bluetooth','dark'].includes(key))return;
        const state=this.state(key);
        if(!state.interactive)return;
        this._busy[key]=true;this._errors[key]=false;this._emit();
        const done=error=>{
            if(this._disposed)return;
            this._busy[key]=false;this._errors[key]=Boolean(error);
            if(error)console.warn('[Elvora Control] '+key+': '+error.message);
            this._emit();
        };
        try{
            if(key==='wifi'){
                this._setProperty(Gio.DBus.system,NM_BUS,NM_PATH,NM_BUS,'WirelessEnabled',!state.active,done);
            }else if(key==='bluetooth'){
                this._setProperty(Gio.DBus.session,BT_BUS,BT_PATH,BT_BUS,'BluetoothAirplaneMode',state.active,error=>{
                    if(!error&&!state.active){
                        try{this._bt.default_adapter_powered=true;}catch(e){error=e;}
                    }
                    done(error);
                });
            }else{
                done(this._settings.set_string('color-scheme',state.active?'default':'prefer-dark')?null:new Error('Setting was rejected'));
            }
        }catch(error){done(error);}
    }
    destroy(){
        this._disposed=true;this._cancel.cancel();
        for(const [object,id] of this._signals.splice(0)){try{object.disconnect(id);}catch(_){}}
        this._nm=this._bt=this._rfkill=this._settings=null;
    }
}
