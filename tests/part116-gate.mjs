import assert from 'node:assert/strict';
import fs from 'node:fs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {folderLayout} from '../image/ubuntu/material-expressive/folder-layout.mjs';
import {globalMenuLayout} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {workspaceAperture,workspaceMaskOpacity,workspaceShape,expressiveShapes} from '../image/ubuntu/material-expressive/part114-motion.mjs';
import {POWER_PROFILES,SESSION_ACTIONS,batteryState,powerIconNames} from '../image/ubuntu/material-expressive/power-layout.mjs';
import {NOTCH_TABS} from '../image/ubuntu/material-expressive/notch-layout.mjs';
for(const [w,h] of [[640,480],[800,600],[1366,768],[1920,1080],[1080,1920],[3840,2160]]){
    const frame=frameGeometry(w,h),i=frame.inner;
    for(const vertical of [true,false]){
        for(const y of [i.y+5,i.y+i.height/2,i.y+i.height-40]){
            const a={x:vertical?5:i.x+i.width/2,y:vertical?y:h-24,width:30,height:30};
            const g=folderLayout(frame,a,vertical);assert(g);
            const c=g.content;
            assert.equal(g.panel.edge,vertical?'left':'bottom');
            assert(c.x>=i.x&&c.y>=i.y&&c.x+c.width<=i.x+i.width&&c.y+c.height<=i.y+i.height);
            assert(c.width>=190&&c.height>=190);
            assert(g.panel.restCenter>=0&&g.panel.restCenter<=g.panel.length);
        }
    }
    const menu=globalMenuLayout(frame,w*2);assert(menu);
    assert(!Object.hasOwn(menu,'clipboard'));assert(menu.app.x+menu.app.width<=w-12);
    for(const shape of expressiveShapes){
        for(const direction of [-1,1]){
            for(const t of [0,.01,.15,.25,.5,.75,.9,.99,1]){
                const p=workspaceAperture(t,shape,w,h,direction);assert(p.flat().every(Number.isFinite));
                if(t===0||t===1){assert(Math.min(...p.map(v=>v[0]))<0);assert(Math.max(...p.map(v=>v[0]))>w);}
                assert(workspaceMaskOpacity(t)>=0&&workspaceMaskOpacity(t)<=1);
            }
        }
    }
}
assert.equal(folderLayout(null,{}),null);
assert.equal(workspaceMaskOpacity(0),0);assert.equal(workspaceMaskOpacity(1),0);
assert(workspaceMaskOpacity(.5)>.9);assert.equal(workspaceShape(0),workspaceShape(expressiveShapes.length));assert.notEqual(workspaceShape(0),workspaceShape(1));
assert.deepEqual(NOTCH_TABS,['Clock','Media','Activity']);
assert(!SESSION_ACTIONS.some(a=>a.icon==='media-playback-pause-symbolic'));
assert.equal(batteryState(false,0,0).icon,'ac-adapter-symbolic');
for(const item of [...POWER_PROFILES,...SESSION_ACTIONS]){const names=powerIconNames(item.icon);assert.equal(names[0],item.icon);assert(names.length>=2);}
const build=fs.readFileSync('build/ubuntu-live.sh','utf8');
assert(!build.includes('bash build/install-clipboard.sh'));assert(!build.includes('clipboard-history@alexsaveau.dev'));assert(build.includes('show-in-lock-screen=false'));assert(build.includes('folder-panel.js'));
const manifest=JSON.parse(fs.readFileSync('image/ubuntu/shell-extensions.json','utf8'));
assert(!manifest.extensions.some(e=>e.uuid==='clipboard-history@alexsaveau.dev'));
const p='image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/',l='image/ubuntu/extensions/elvora-launcher@nexora-tech26/';
assert(!fs.readFileSync(p+'global-menu.js','utf8').includes('clipboard'));
assert(!fs.readFileSync(p+'dynamic-notch.js','utf8').includes('Clipboard'));
const folder=fs.readFileSync(l+'folder-panel.js','utf8'),launcher=fs.readFileSync(l+'extension.js','utf8');
for(const c of ['new AttachedPanel','closeFramePanels()','Gio.Cancellable','NOFOLLOW_SYMLINKS','next_files_async(128','KEY_Escape','removeChrome','smoothScroll'])assert(folder.includes(c));
for(const c of ['new FolderPanel','this._folderPanel.toggle(button,dir,label)','this._folderPanel?.close()'])assert(launcher.includes(c));
console.log('ELVORA_PART116_GATE_OK');
