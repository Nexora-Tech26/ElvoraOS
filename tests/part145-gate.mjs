import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/desktop-widgets.js','utf8')
    .replace(/^import .*;$/gm,'').replace('export class','class');
const Main={sessionMode:{},overview:{}};
const timers=new Map();
let id=0,refresh=0;
const GLib={timeout_add_seconds(_,delay,fn){timers.set(++id,fn);return id;},
    source_remove(key){assert(timers.delete(key));}};
const Widgets=vm.runInNewContext(src+'\nDesktopWidgets',{Main,GLib,Clutter:{ActorAlign:{CENTER:0}}});
const widgets=Object.assign(Object.create(Widgets.prototype),{
    root:{destroy(){}},labels:new Map(),refresh(){refresh++;}});
widgets.sync();assert.equal(timers.size,0);
widgets.labels.set('note',{});
widgets.sync();assert.equal(timers.size,0);
widgets.labels.set('clock',{});
for(let i=0;i<20;i++){
    const before=refresh;
    widgets.sync();widgets.sync();
    assert.equal(refresh,before+1);
    assert.equal(timers.size,1);
    Main.sessionMode.isLocked=true;
    widgets.sync();assert.equal(timers.size,0);
    Main.sessionMode.isLocked=false;
    Main.overview.visible=true;
    widgets.sync();assert.equal(timers.size,0);
    Main.overview.visible=false;
}
widgets.sync();widgets.destroy();assert.equal(timers.size,0);
console.log('ELVORA_WIDGET_IDLE_OK');
