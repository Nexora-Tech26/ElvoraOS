// Reuse the GNOME Shell mixer and brightness manager. Do not close shared
// connections or invoke external commands / write sysfs as root.
import Gvc from 'gi://Gvc';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {getMixerControl} from 'resource:///org/gnome/shell/ui/status/volume.js';
import {normalized,volumeState} from './media-layout.mjs';

export class MediaBackend {
    constructor(changed){
        this._changed=changed;this._signals=[];this._streamSignals=[];this._scaleSignals=[];
        this._disposed=false;this._stream=null;this._scale=null;this._mixer=null;this._brightness=null;
        try{
            this._mixer=getMixerControl();
            for(const signal of ['state-changed','default-sink-changed','stream-added','stream-removed','output-added','output-removed','active-output-update'])
                try{this._connect(this._signals,this._mixer,signal,()=>this._syncAudio());}catch(_){/* optional mixer signal */}
            this._syncAudio(false);
        }catch(e){this._disconnect(this._signals);this._disconnect(this._streamSignals);this._mixer=null;this._stream=null;console.warn('[Elvora Media] Audio: '+e.message);}
        try{
            this._brightness=Main.brightnessManager;
            if(this._brightness){this._connect(this._signals,this._brightness,'changed',()=>this._syncBrightness());this._syncBrightness(false);}
        }catch(e){this._disconnect(this._scaleSignals);this._brightness=null;this._scale=null;console.warn('[Elvora Media] Brightness: '+e.message);}
    }
    _connect(list,obj,signal,callback){list.push([obj,obj.connect(signal,callback)]);}
    _disconnect(list){for(const [obj,id] of list.splice(0)){try{obj.disconnect(id);}catch(_){}}}
    _emit(){if(!this._disposed)this._changed();}
    _syncAudio(emit=true){
        const stream=this._mixer?.get_state()===Gvc.MixerControlState.READY?this._mixer.get_default_sink():null;
        if(stream!==this._stream){
            this._disconnect(this._streamSignals);this._stream=stream;
            if(stream)for(const signal of ['notify::volume','notify::is-muted','notify::port'])
                try{this._connect(this._streamSignals,stream,signal,()=>this._emit());}catch(_){/* optional stream property */}
        }
        if(emit)this._emit();
    }
    _syncBrightness(emit=true){
        const scale=this._brightness?.globalScale??null;
        if(scale!==this._scale){
            this._disconnect(this._scaleSignals);this._scale=scale;
            if(scale)this._connect(this._scaleSignals,scale,'notify::value',()=>this._emit());
        }
        if(emit)this._emit();
    }
    volume(){return volumeState(this._stream,this._mixer?.get_vol_max_norm());}
    brightness(){const value=normalized(this._scale?.value);return {available:value!==null,value:value??0};}
    devices(){
        if(!this._stream)return [];
        return Array.from(this._mixer?.get_sinks()??[]).map(s=>({id:s.get_id(),name:s.get_description?.()||s.get_name?.()||'Audio output',active:s.get_id()===this._stream.get_id()}));
    }
    setVolume(value){
        const v=normalized(value),s=this._stream;
        if(this._disposed||v===null||!this.volume().available)return false;
        try{
            s.volume=Math.round(v*this._mixer.get_vol_max_norm());
            s.push_volume();s.change_is_muted(v===0);return true;
        }catch(e){console.warn('[Elvora Media] Volume: '+e.message);return false;}
    }
    toggleMute(){
        const s=this._stream;
        if(this._disposed||!this.volume().available)return false;
        try{
            if(s.is_muted&&s.volume===0){s.volume=Math.round(.25*this._mixer.get_vol_max_norm());s.push_volume();}
            s.change_is_muted(!s.is_muted);return true;
        }catch(e){console.warn('[Elvora Media] Mute: '+e.message);return false;}
    }
    setBrightness(value){
        const v=normalized(value);
        if(this._disposed||v===null||!this.brightness().available)return false;
        try{this._scale.value=v;return true;}catch(e){console.warn('[Elvora Media] Brightness: '+e.message);return false;}
    }
    selectDevice(id){
        if(this._disposed||!this._stream)return false;
        const sink=Array.from(this._mixer.get_sinks()??[]).find(s=>s.get_id()===id);
        if(!sink)return false;
        try{
            const device=this._mixer.lookup_device_from_stream(sink);
            if(device){this._mixer.change_output(device);return true;}
            return this._mixer.set_default_sink(sink);
        }catch(e){console.warn('[Elvora Media] Output: '+e.message);return false;}
    }
    destroy(){this._disposed=true;this._disconnect(this._streamSignals);this._disconnect(this._scaleSignals);this._disconnect(this._signals);this._stream=this._scale=this._mixer=this._brightness=null;}
}
