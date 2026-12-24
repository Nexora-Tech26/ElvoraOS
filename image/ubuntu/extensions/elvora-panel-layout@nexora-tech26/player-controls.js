import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const path='/org/mpris/MediaPlayer2';
const iface='org.mpris.MediaPlayer2.Player';
const prefix='org.mpris.MediaPlayer2.';
const dbus='org.freedesktop.DBus';

export function playerState(name,props){
    const read=key=>props[key]?.deepUnpack();
    const meta=read('Metadata')??{};
    const playing=read('PlaybackStatus')==='Playing';
    const control=read('CanControl')===true;
    const title=meta['xesam:title']?.deepUnpack()||name.slice(prefix.length);
    const artists=meta['xesam:artist']?.deepUnpack();
    return {name,playing,title:String(title),artist:Array.isArray(artists)?artists.join(', '):'',
        Previous:control&&read('CanGoPrevious')===true,
        PlayPause:control&&read(playing?'CanPause':'CanPlay')===true,
        Next:control&&read('CanGoNext')===true};
}

export class PlayerControls {
    constructor(update){
        this.update=update;
        this.bus=Gio.DBus.session;
        this.cancel=new Gio.Cancellable();
        this.generation=0;
        this.ids=[
            this.bus.signal_subscribe(dbus,dbus,'NameOwnerChanged','/org/freedesktop/DBus',null,
                Gio.DBusSignalFlags.NONE,(_b,_s,_p,_i,_m,v)=>{
                    if(v.deepUnpack()[0].startsWith(prefix))this.queue();
                }),
            this.bus.signal_subscribe(null,'org.freedesktop.DBus.Properties','PropertiesChanged',
                path,iface,Gio.DBusSignalFlags.NONE,()=>this.queue()),
        ];
        this.refresh();
    }
    queue(){
        if(this.timer||this.cancel.is_cancelled())return;
        this.timer=GLib.timeout_add(GLib.PRIORITY_DEFAULT,100,()=>{
            this.timer=0;this.refresh();return GLib.SOURCE_REMOVE;
        });
    }
    call(name,object,api,method,params=null){
        return new Promise((resolve,reject)=>{
            this.bus.call(name,object,api,method,params,null,Gio.DBusCallFlags.NO_AUTO_START,
                1200,this.cancel,(bus,res)=>{
                    try{resolve(bus.call_finish(res).deepUnpack()[0]);}catch(e){reject(e);}
                });
        });
    }
    async refresh(){
        const generation=++this.generation;
        let players=[];
        try{
            const names=await this.call(dbus,'/org/freedesktop/DBus',dbus,'ListNames');
            players=await Promise.all(names.filter(n=>n.startsWith(prefix)).sort().map(async name=>{
                try{
                    const props=await this.call(name,path,'org.freedesktop.DBus.Properties','GetAll',
                        new GLib.Variant('(s)',[iface]));
                    return playerState(name,props);
                }catch(_){return null;}
            }));
        }catch(_){}
        if(this.cancel.is_cancelled()||generation!==this.generation)return;
        this.current=players.find(p=>p?.playing)??players.find(Boolean)??null;
        this.update(this.current);
    }
    action(method){
        if(!['Previous','PlayPause','Next'].includes(method)||!this.current?.[method])return;
        this.call(this.current.name,path,iface,method).catch(()=>{}).finally(()=>this.queue());
    }
    destroy(){
        this.cancel.cancel();
        if(this.timer)GLib.Source.remove(this.timer);
        for(const id of this.ids)this.bus.signal_unsubscribe(id);
    }
}
