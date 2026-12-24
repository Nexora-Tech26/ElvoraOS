import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {MotionTrack,mixColor,parseColor} from '../image/ubuntu/material-expressive/motion.mjs';
class Signals {
    constructor(){this.handlers=new Map();this.next=1;}
    connect(name,fn){const id=this.next++;this.handlers.set(id,{name,fn});return id;}
    disconnect(id){assert(this.handlers.delete(id));}
    emit(name,...args){for(const {name:n,fn} of [...this.handlers.values()])if(n===name)fn(this,...args);}
}
class Timeline extends Signals {
    constructor(ms){super();this.ms=ms;this.running=false;}
    start(){this.running=true;}
    stop(){this.running=false;}
}
const timelines=[];
const Clutter={Timeline:{new_for_actor(actor,ms){assert(actor);const t=new Timeline(ms);timelines.push(t);return t;}}};
const settings=new Signals();settings.enabled=true;settings.get_boolean=()=>settings.enabled;
const Gio={Settings:{new:()=>settings}};
let timestamp=1000000;const GLib={get_monotonic_time:()=>timestamp};
const actor=new Signals();actor.mapped=true;
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/motion-driver.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Driver=vm.runInNewContext(source+'\nActorMotion',{Clutter,Gio,GLib,MotionTrack,mixColor,parseColor});
const d=new Driver(actor);let result=0;
d.animate(0,1,v=>result=v);const first=timelines.at(-1);
assert.equal(first.ms,400);first.emit('new-frame',100);assert(result>0);
const oldValue=result;
const stale=[...first.handlers.values()].find(x=>x.name==='new-frame').fn;
d.retarget(0,v=>result=v);const second=timelines.at(-1);
assert.equal(first.running,false);assert.equal(first.handlers.size,0);
second.emit('new-frame',0);assert.equal(result,oldValue);
stale(first,400);assert.equal(result,oldValue);
second.emit('completed');assert.equal(result,0);assert.equal(second.handlers.size,0);
d.animate(0,1,v=>result=v);settings.enabled=false;settings.emit('changed::enable-animations');
assert.equal(result,1);assert.equal(timelines.at(-1).running,false);
const num=timelines.length;d.animate(1,0,v=>result=v);assert.equal(result,0);assert.equal(timelines.length,num);
settings.enabled=true;actor.mapped=false;d.animate(0,1,v=>result=v);assert.equal(result,1);
actor.mapped=true;let rgb;d.color('#000000','#FFFFFF',v=>rgb=v);
const color=timelines.at(-1);color.emit('new-frame',150);assert.match(rgb,/^#[0-9A-F]{6}$/);
color.emit('completed');assert.equal(rgb,'#FFFFFF');
let completed=0;
d.animate(0,1,v=>result=v,'panel',()=>completed++);
d.retarget(0,v=>result=v,'panel',()=>completed+=10);
assert.equal(completed,10);
d.animate(0,1,v=>result=v,'panel',()=>completed++);
actor.emit('destroy');
assert.equal(completed,10);
assert.equal(timelines.at(-1).handlers.size,0);assert.equal(settings.handlers.size,0);assert.equal(actor.handlers.size,0);
assert.equal(d.retarget(0,()=>{}),false);
// Simulate actual timeline events, including duplicated and delayed frames.
for(const hz of [30,60,120,144]){
    const target=new Signals();target.mapped=true;
    const driver=new Driver(target);
    const writes=[];let done=0;
    driver.animate(0,1,x=>writes.push(x),'panel',()=>done++);
    const timeline=timelines.at(-1);
    const reference=new MotionTrack(0,{role:'panel',bounded:true});
    reference.retarget(1,0);
    for(let i=0;i*1000/hz<timeline.ms;i++){
        if(i>2&&i<6)continue;
        const t=Math.round(i*1000/hz);
        timeline.emit('new-frame',t);
        assert.equal(writes.at(-1),reference.sample(t).value);
        const count=writes.length;
        timeline.emit('new-frame',t);
        timeline.emit('new-frame',t-1);
        assert.equal(writes.length,count);
    }
    timeline.emit('new-frame',timeline.ms);
    const count=writes.length;
    timeline.emit('completed');
    assert.equal(writes.at(-1),1);
    assert.equal(writes.length,count);
    assert.equal(done,1);
    assert.equal(timeline.handlers.size,0);
    driver.dispose();
}
const glassSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/glass-style.js','utf8')
    .replace(/^import .*;$/gm,'').replaceAll('export function','function');
const glass=vm.runInNewContext(glassSource+'\n;({glassOpacity,glassEnabled})');
for(const lightweight of [true,false]){
    const config={get_boolean:key=>key==='lightweight-effects'?lightweight:true,get_double:()=>.8};
    assert.equal(glass.glassEnabled(config),!lightweight);
    assert.equal(glass.glassOpacity(config),lightweight?1:.8);
}
console.log('ELVORA_MOTION_DRIVER_GATE_OK');
