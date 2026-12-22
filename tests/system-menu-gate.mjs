import assert from 'node:assert/strict';
import fs from 'node:fs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {systemMenuLayout,SYSTEM_SHORTCUTS,actionAvailable,resolveShortcut} from '../image/ubuntu/material-expressive/system-menu-layout.mjs';
import {SESSION_ACTIONS} from '../image/ubuntu/material-expressive/power-layout.mjs';

for(const [w,h] of [[1920,1080],[1366,768],[640,480],[1080,1920],[3840,2160]]){
    const g=frameGeometry(w,h),l=systemMenuLayout(g);assert(l);
    assert.equal(l.panel.edge,'top');
    assert(l.button.y>=0&&l.button.y+l.button.height<=g.inner.y);
    assert(l.button.x>=g.inner.x&&l.button.x+l.button.width<=l.panel.origin.x+l.panel.length);
    assert(l.content.x>=g.inner.x&&l.content.y>=g.inner.y);
    assert(l.content.x+l.content.width<=g.inner.x+g.inner.width);
    assert(l.content.y+l.content.height<=g.inner.y+g.inner.height);
}
assert.equal(systemMenuLayout(frameGeometry(320,240)),null);
const session={hasWindows:true,isLocked:false,isGreeter:false};
for(const a of SESSION_ACTIONS){
    const key=a.property.replace(/-([a-z])/g,(_m,c)=>c.toUpperCase());
    assert(actionAvailable({[key]:true},a,session));
    assert(!actionAvailable({},a,session));
    assert(!actionAvailable({[key]:true},a,{...session,isLocked:true}));
    assert(!actionAvailable({[key]:true},a,{...session,isGreeter:true}));
    assert(!actionAvailable({[key]:true},a,{...session,hasWindows:false}));
}
for(const s of SYSTEM_SHORTCUTS){
    assert(s.ids.length&&s.icon&&s.label);
    assert.equal(resolveShortcut(s,()=>null),null);
    const target={};assert.equal(resolveShortcut(s,id=>id===s.ids.at(-1)?target:null),target);
}
const shell=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/system-menu.js','utf8');
for(const contract of ['remember-recent-files','activateAction(action.id)','removeChrome','captured-event','KEY_Escape','this._signals.splice(0)','ensureActorVisibleInScrollView'])assert(shell.includes(contract));
assert(!shell.includes('spawn_command_line')&&!shell.includes('systemctl'));
console.log('ELVORA_SYSTEM_MENU_GATE_OK');
