import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {mediaLayout,normalized,volumeState} from '../image/ubuntu/material-expressive/media-layout.mjs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
for(const [w,h] of [[1920,1080],[1366,768],[1080,1920],[3840,2160]]){
    const frame=frameGeometry(w,h),m=mediaLayout(frame);
    assert(m);assert.equal(m.button.width,26);assert(m.button.x>=frame.inner.x+frame.inner.width-m.panel.restDepth&&m.button.x+m.button.width<=w);
    assert(m.button.y+m.button.height<frame.inner.y+frame.inner.height/2);
    assert.equal(m.panel.origin.x,frame.inner.x+frame.inner.width);
    for(const p of [.05,.4,1])assert(traceAttachment(new Proxy({}, {get:()=> (...v)=>assert(v.every(Number.isFinite))}),m.panel,p));
}
assert.equal(mediaLayout(frameGeometry(320,240)),null);
assert.equal(normalized(NaN),null);assert.equal(normalized(-1),0);assert.equal(normalized(5),1);
assert.deepEqual(volumeState(null,100),{available:false,value:0,muted:false});
class Signal {
    constructor(props={}){Object.assign(this,props);this.handlers=new Map();this.next=1;}
    connect(name,fn){const i=this.next++;this.handlers.set(i,[name,fn]);return i;}
    disconnect(i){assert(this.handlers.delete(i));}
    emit(name){for(const [n,fn] of [...this.handlers.values()])if(n===name)fn(this);}
}
const makeSink=(id,name)=>new Signal({volume:50,is_muted:false,get_id:()=>id,get_description:()=>name,
    push_volume(){this.pushed=true;this.emit('notify::volume');},change_is_muted(v){this.is_muted=v;this.emit('notify::is-muted');}});
const a=makeSink(1,'Speakers'),b=makeSink(2,'HDMI');
const mixer=new Signal({sink:a,ready:true,get_state(){return this.ready?1:0;},get_default_sink(){return this.sink;},
    get_sinks:()=>[a,b],get_vol_max_norm:()=>100,lookup_device_from_stream:s=>s,change_output(s){this.sink=s;this.emit('default-sink-changed');}});
const scale=new Signal({value:.6});const brightnessManager=new Signal({globalScale:scale});
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/media-backend.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Backend=vm.runInNewContext(source+'\nMediaBackend',{Gvc:{MixerControlState:{READY:1}},Main:{brightnessManager},getMixerControl:()=>mixer,normalized,volumeState,console});
let changes=0;const backend=new Backend(()=>changes++);
assert.equal(backend.volume().value,.5);assert.equal(backend.brightness().value,.6);
assert(backend.setVolume(.8));assert.equal(a.volume,80);assert(a.pushed);assert(!a.is_muted);
assert(backend.toggleMute());assert(a.is_muted);assert(backend.setVolume(0));assert(a.is_muted);assert(backend.toggleMute());assert.equal(a.volume,25);
assert.equal(backend.setVolume(NaN),false);
assert(backend.selectDevice(2));assert.equal(backend.devices().find(d=>d.active).id,2);assert.equal(a.handlers.size,0);
assert(!backend.selectDevice(99));
assert(backend.setBrightness(.4));assert.equal(scale.value,.4);
brightnessManager.globalScale=null;brightnessManager.emit('changed');assert(!backend.brightness().available);assert(!backend.setBrightness(.3));
assert.equal(scale.handlers.size,0);
mixer.ready=false;mixer.emit('state-changed');assert(!backend.volume().available);assert(!backend.toggleMute());assert.equal(b.handlers.size,0);
assert(changes>0);backend.destroy();assert.equal(mixer.handlers.size,0);assert.equal(brightnessManager.handlers.size,0);
assert(!backend.setVolume(.5));assert(!backend.setBrightness(.5));
const mediaPanel=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/media-panel.js','utf8');
assert(!mediaPanel.includes('quickSettings'));
assert(mediaPanel.indexOf('this._panel.show(this.layout.spec)')<mediaPanel.indexOf('new MediaBackend(refresh)'));
assert(mediaPanel.includes('this._showUnavailable()'));
// Even a failed device backend must leave the custom surface open.
const panelSource=mediaPanel.replace(/^import .*;$/gm,'').replace('export class','class');
const stage={get_key_focus:()=>null,connect:()=>1};
const Panel=vm.runInNewContext(panelSource+'\nMediaPanel',{
    global:{stage},MediaBackend:class{constructor(){throw Error('offline');}},console:{warn(){}}
});
const instance=Object.create(Panel.prototype);
const slider=()=>({reactive:true,can_focus:true,opacity:255});
Object.assign(instance,{_onOpen(){},_button:{},_content:{},_root:{set_child_above_sibling(){}},
    _panel:{show(){return true;}},layout:{spec:{}},_status:{hide(){},show(){this.visible=true;}},
    _volume:slider(),_brightness:slider(),_volumeLabel:{},_brightnessLabel:{}});
instance.open();
assert(instance._open&&instance._button.checked&&instance._status.visible);
assert.equal(instance._volumeLabel.text,'Unavailable');
assert.equal(instance._volume.reactive,false);

console.log('ELVORA_MEDIA_GATE_OK');
