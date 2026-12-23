import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {globalMenuLayout,clipboardIndicator} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {workspaceWindow} from '../image/ubuntu/material-expressive/workspaces.mjs';
import {startLayout,startGrid} from '../image/ubuntu/material-expressive/start-layout.mjs';
import {powerLayout} from '../image/ubuntu/material-expressive/power-layout.mjs';
import {selectPagedApps} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
for(const [w,h] of [[640,480],[800,600],[1366,768],[1920,1080],[1080,1920],[3840,2160]]){
    const g=frameGeometry(w,h);
    for(const preferred of [100,340,520,960,3000]){
        const l=globalMenuLayout(g,preferred);assert(l);
        assert(l.button.x+l.button.width+12<=l.app.x);
        assert(l.app.x+l.app.width<l.clipboard.x);
        assert(l.clipboard.x+l.clipboard.width<=w);
        assert(l.button.width<=l.maxWidth);
        if(preferred<=l.maxWidth)assert.equal(l.button.width,preferred);
    }
    const start=startLayout(g);if(start){const {columns,tile}=startGrid(start.content.width);assert(columns>=2&&columns<=5);assert(columns*tile+(columns-1)*6<=start.content.width);}
    const power=powerLayout(g);if(power)assert(power.content.height>=308);
}
const clip={_elvoraClipboardIndicator:true,container:{}};
assert.equal(clipboardIndicator({other:{container:{}},clip}),clip);
assert.equal(clipboardIndicator({other:{container:{}}}),null);
for(let active=0;active<12;active++){const view=workspaceWindow(12,active,4);assert(!view.overflow);assert.equal(view.indices.length,4);assert(view.indices.includes(active));}
const page=selectPagedApps(['a','b','c'],['d','e'],'e',2);
assert.deepEqual(page.ids,['e']);assert.equal(page.pages,3);
assert.deepEqual(selectPagedApps(['a','b','c'],['d','e'],'e',2,1).ids,['c','d']);
const prefix='image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/';
const source=fs.readFileSync(prefix+'smooth-scroll.js','utf8').replace(/^import .*;$/gm,'').replace('export function','function');
let time=1000000,enabled=true,callback,dest=[];
const Clutter={ScrollDirection:{UP:0,DOWN:1,LEFT:2,RIGHT:3,SMOOTH:4},EVENT_STOP:1,EVENT_PROPAGATE:0,AnimationMode:{EASE_OUT_CUBIC:1}};
const smooth=vm.runInNewContext(source+'\nsmoothScroll',{Clutter,GLib:{get_monotonic_time:()=>time},St:{Settings:{get:()=>({enable_animations:enabled})}}});
const a={lower:0,upper:400,page_size:100,step_increment:48,value:0,ease(v){dest.push(v);},remove_transition(){}};
smooth({vadjustment:a,connect(_s,f){callback=f;}});
assert.equal(callback(null,{get_scroll_direction:()=>1}),1);time+=25000;callback(null,{get_scroll_direction:()=>1});assert.deepEqual(dest,[48,96]);
assert.equal(callback(null,{get_scroll_direction:()=>4}),0);
enabled=false;callback(null,{get_scroll_direction:()=>1});assert.equal(a.value,48);
const start=fs.readFileSync(prefix+'start-panel.js','utf8'),power=fs.readFileSync(prefix+'power-panel.js','utf8');
assert(start.includes('startGrid'));assert(start.includes("title==='Apps'"));
assert(!power.includes('new St.ScrollView'));assert(power.includes('i+=3'));
const greeter=fs.readFileSync('image/ubuntu/extensions/elvora-greeter@nexora-tech26/extension.js','utf8');
assert(greeter.includes('get_day_of_week'));assert(!greeter.includes('calendar-server'));assert(!greeter.includes('Clipboard'));
console.log('ELVORA_PART115_GATE_OK');
