import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {powerLayout,batteryState,profileState,SESSION_ACTIONS} from '../image/ubuntu/material-expressive/power-layout.mjs';
import {mediaLayout} from '../image/ubuntu/material-expressive/media-layout.mjs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
for(const [w,h] of [[1920,1080],[1366,768],[1080,1920],[3840,2160]]){
    const g=frameGeometry(w,h),p=powerLayout(g),m=mediaLayout(g);
    assert(p);assert.equal(p.button.width,26);assert(p.button.x>=g.inner.x+g.inner.width-p.panel.restDepth&&p.button.x+p.button.width<=w);
    assert.equal(p.button.y,m.button.y+m.button.height+8);
    assert.equal(p.panel.origin.x,g.inner.x+g.inner.width);
    for(const k of [.1,.5,1])assert(traceAttachment(new Proxy({}, {get:()=> (...v)=>assert(v.every(Number.isFinite))}),p.panel,k));
}
assert.equal(powerLayout(frameGeometry(320,240)),null);
assert.equal(batteryState(false,0,0).label,'No battery detected');
assert.equal(batteryState(true,79.8,1).percentage,80);
assert.equal(batteryState(true,100,4).icon,'battery-level-100-charged-symbolic');
assert(!batteryState(true,NaN,0).available);
assert.equal(profileState([{Profile:'balanced'}],'balanced').filter(p=>p.available).length,1);
assert(profileState([{Profile:{deep_unpack:()=>'power-saver'}}],'power-saver')[0].active);
class Signal {
    constructor(props={}){Object.assign(this,props);this.handlers=new Map();this.next=1;}
    connect(name,fn){const i=this.next++;this.handlers.set(i,[name,fn]);return i;}
    disconnect(i){assert(this.handlers.delete(i));}
    emit(name){for(const [n,fn] of [...this.handlers.values()])if(n===name)fn(this);}
}
const actions=new Signal({canPowerOff:true,canRestart:true,canSuspend:false,canLockScreen:true,canLogout:true,canSwitchUser:false,
    forceUpdate(){this.updated=true;},activateAction(id){this.last=id;}});
const service=(props)=>new Signal({props,owner:true,get_name_owner(){return this.owner?'owner':null;},get_cached_property(key){return {deep_unpack:()=>this.props[key]};}});
const battery=service({IsPresent:true,Percentage:71,State:2});
const profiles=service({Profiles:[{Profile:'balanced'},{Profile:'power-saver'}],ActiveProfile:'balanced'});
const calls=[],pending=[];class Variant{constructor(type,value){this.type=type;this.value=value;}}
class Cancellable{cancel(){this.cancelled=true;}}
const Gio={Cancellable,DBusProxy:{new_for_bus(_type,_flag,_info,bus,_path,_iface,_cancel,cb){pending.push(()=>cb(null,bus.includes('PowerProfiles')?profiles:battery));},new_for_bus_finish:p=>p},
    BusType:{SYSTEM:0},DBusProxyFlags:{NONE:0},DBusCallFlags:{NONE:0},DBus:{system:{call(...args){calls.push(args);}}}};
const mode={hasWindows:true,isLocked:false,isGreeter:false};
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/power-backend.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Backend=vm.runInNewContext(source+'\nPowerBackend',{Gio,GLib:{Variant},Main:{sessionMode:mode},SystemActions:{getDefault:()=>actions},batteryState,profileState,SESSION_ACTIONS,console});
let changes=0;const backend=new Backend(()=>changes++);
assert(actions.updated);assert(!backend.battery().available);
pending.splice(0).forEach(f=>f());
assert.equal(backend.battery().percentage,71);assert(!backend.profiles().find(p=>p.id==='performance').available);
assert(!backend.setProfile('performance'));assert(!backend.setProfile('balanced'));
assert(backend.setProfile('power-saver'));assert.equal(calls.length,1);assert(!backend.setProfile('power-saver'));
assert.equal(calls[0][4].value[2].value,'power-saver');
profiles.props.ActiveProfile='power-saver';profiles.emit('g-properties-changed');
calls[0].at(-1)({call_finish(){}},{});assert(backend.profiles()[0].active);
assert(backend.setProfile('balanced'));
calls[1].at(-1)({call_finish(){throw new Error('injected policy denial');}},{});assert(backend.error);assert(backend.profiles()[0].active);
assert(!backend.activate('suspend'));assert(backend.activate('restart'));assert.equal(actions.last,'restart');
mode.isLocked=true;assert(!backend.activate('power-off'));mode.isLocked=false;
profiles.owner=false;profiles.emit('notify::g-name-owner');assert(!backend.profiles().some(p=>p.available));
battery.props.IsPresent=false;battery.emit('g-properties-changed');assert.equal(backend.battery().label,'No battery detected');
assert(changes>0);backend.destroy();
assert.equal(actions.handlers.size,0);assert.equal(battery.handlers.size,0);assert.equal(profiles.handlers.size,0);assert(!backend.activate('restart'));assert(!backend.setProfile('balanced'));
const closing=new Backend(()=>assert.fail('Disposed backend must not emit'));
closing.destroy();pending.splice(0).forEach(f=>f());
assert.equal(actions.handlers.size,0);assert.equal(battery.handlers.size,0);assert.equal(profiles.handlers.size,0);
console.log('ELVORA_POWER_GATE_OK');
