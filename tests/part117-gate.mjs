import assert from 'node:assert/strict';
import fs from 'node:fs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {spotlightLayout} from '../image/ubuntu/material-expressive/start-layout.mjs';
import {globalDropdownLayout} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {workAreaPlan} from '../image/ubuntu/material-expressive/work-area.mjs';
const m={x:0,y:0,width:1920,height:1080},f=frameGeometry(m.width,m.height);
assert.equal(f.radius,18);
assert(workAreaPlan(m).area.x>=f.inner.x+6);
for(const layout of [spotlightLayout(f),globalDropdownLayout(f,960)]){
    assert(layout?.panel);assert.equal(layout.panel.edge,'top');
    const c=layout.content;assert(c.x>=f.inner.x&&c.y>=f.inner.y&&c.x+c.width<=f.inner.x+f.inner.width&&c.y+c.height<=f.inner.y+f.inner.height);
}
const p='image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/';
const read=n=>fs.readFileSync(n,'utf8');
assert(read(p+'extension.js').includes("addKeybinding('elvora-search'"));
assert(read(p+'glass-style.js').includes('Shell.BlurMode.BACKGROUND'));
assert(read(p+'attached-panel.js').includes('glassOpacity(this._glass)'));
assert(read(p+'desktop-widgets.js').includes('global.window_group.insert_child_above'));
assert(read('image/ubuntu/elvora-appearance').includes('Frosted Glass'));
const lock=JSON.parse(read('image/ubuntu/extensions/elvora-lock-screen@nexora-tech26/metadata.json'));
assert(lock['session-modes'].includes('unlock-dialog'));
const countries=JSON.parse(read('image/ubuntu/installer/world-countries.json'));
assert(countries.length>=170&&countries.some(x=>x.code==='PL'));
assert(read('image/ubuntu/installer/elvora-installer').includes('"Applications", "Review", "Progress"'));
console.log('ELVORA_PART117_GATE_OK');
