import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {globalMenuLayout} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {notchLayout,insideNotch,formatRemaining,TimerModel,selectPlayer,mediaCapabilities} from '../image/ubuntu/material-expressive/notch-layout.mjs';
for(const [w,h] of [[1920,1080],[1366,768],[640,480],[1080,1920],[3840,2160]]){
    const g=frameGeometry(w,h),l=notchLayout(g);assert(l);
    assert.equal(l.button.x+l.button.width/2,w/2);
    assert.equal(l.button.y+l.button.height,g.inner.y);
    assert.equal(l.panel.edge,'top');
    assert(l.content.x>=g.inner.x&&l.content.x+l.content.width<=g.inner.x+g.inner.width);
    assert(l.content.y>=g.inner.y&&l.content.y+l.content.height<=g.inner.y+g.inner.height);
    const menu=globalMenuLayout(g);if(menu)assert(Math.abs(menu.button.x+menu.button.width/2-w/2)<=1); // retained model, never instantiated in desktop
    assert(insideNotch(l,w/2,l.button.y+l.button.height/2));assert(insideNotch(l,w/2,g.inner.y+50));
    assert(!insideNotch(l,0,h-1));
}
assert.equal(notchLayout(frameGeometry(320,240)),null);
assert(!fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-renderer.js','utf8').includes('new DynamicNotch'));
const timer=new TimerModel(1);
assert.equal(timer.state,'idle');assert(timer.start(1000));assert(!timer.start(1001));
assert(!timer.tick(11000));assert.equal(timer.remaining,50000);assert(timer.pause(21000));assert.equal(timer.remaining,40000);
assert(!timer.tick(100000));assert.equal(timer.remaining,40000);assert(timer.start(100000));
assert(timer.tick(140001));assert.equal(timer.state,'finished');assert(!timer.tick(150000));assert.equal(formatRemaining(timer.remaining),'00:00');
assert(timer.start(160000));assert.equal(timer.remaining,60000);timer.reset();assert.equal(timer.state,'idle');
assert(!timer.setMinutes(0));assert(!timer.setMinutes(100));assert(timer.setMinutes(25));assert.equal(timer.remaining,1500000);
assert.equal(formatRemaining(59999),'01:00');
const player=(status,owner=':1.9')=>({status,canPlay:true,canGoNext:true,canGoPrevious:false,_playerProxy:{g_name_owner:owner,CanControl:true,CanPause:true,CanPlay:true}});
const paused=player('Paused'),playing=player('Playing'),gone=player('Playing',null);
assert.equal(selectPlayer([gone,paused,playing]),playing);assert.equal(selectPlayer([gone]),null);
assert.deepEqual(mediaCapabilities(playing),{play:true,previous:false,next:true});
playing._playerProxy.CanPause=false;assert(!mediaCapabilities(playing).play);
assert.deepEqual(mediaCapabilities(gone),{play:false,previous:false,next:false});
const src=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/dynamic-notch.js','utf8');
for(const contract of ['enter-event','leave-event','insideNotch(','KEY_Escape','elvoraNotchSnapshot','elvoraNotchSelect','_mediaSource','_cancelHover','removeChrome','this._body?.destroy_all_children()'])assert(src.includes(contract));
// Run the actual timer service against a deterministic GLib main loop.
let now=0,id=0,notifications=0,events=0;
const timers=new Map();
const GLib={PRIORITY_DEFAULT:0,SOURCE_REMOVE:false,SOURCE_CONTINUE:true,
 get_monotonic_time:()=>now*1000,timeout_add:(_p,_ms,fn)=>{timers.set(++id,fn);return id;},
 source_remove:i=>timers.delete(i)};
const serviceSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/notch-timer.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const NotchTimer=vm.runInNewContext(serviceSource+'\nNotchTimer',{GLib,Main:{notify:()=>notifications++},TimerModel,console});
const service=new NotchTimer(),unsubscribe=service.subscribe(()=>events++);
service.setMinutes(1);service.toggle();assert.equal(timers.size,1);
now=30000;for(const fn of timers.values())fn();assert.equal(service.model.remaining,30000);
service.toggle();assert.equal(timers.size,0);assert.equal(service.model.state,'paused');
now=100000;service.toggle();now=130000;for(const [id,fn] of timers)if(!fn())timers.delete(id);
assert.equal(notifications,1);assert.equal(service.model.state,'finished');assert.equal(timers.size,0);
unsubscribe();const last=events;service.toggle();service.destroy();assert.equal(timers.size,0);assert.equal(events,last);
console.log('ELVORA_NOTCH_GATE_OK');
