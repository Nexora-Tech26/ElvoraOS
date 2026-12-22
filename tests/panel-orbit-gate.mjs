import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'elvora-orbit-'));
try {
    const file=path.join(tmp,'panelBar.js');
    fs.writeFileSync(file, "import * as Main from 'resource:///org/gnome/shell/ui/main.js';\nfunction runStart() { Main.panel._leftBox.get_children(); }\nexport function addBarButton(role, btn, rank) { Main.panel.addToStatusArea(role, btn, rank, 'left'); }\n");
    execFileSync('python3',['build/configure-global-menu.py',tmp]);
    const kiwi={},activities={}, left=[kiwi,activities],center=[];
    const Main={panel:{_leftBox:{get_children:()=>left},_centerBox:{get_children:()=>center},statusArea:{activities:{container:activities}},
        addToStatusArea(role,btn,index,zone){(zone==='left'?left:center).splice(index,0,{first_child:btn,role});}}};
    const js=fs.readFileSync(file,'utf8').replace(/^import .*;$/gm,'').replace('export function','function');
    const add=vm.runInNewContext(js+'\naddBarButton',{Main});
    add('orbit-fallback-0',{_globalMenuAppName:true},0);
    const actual={_globalMenuButton:true};add('orbit-fallback-1',actual,1);
    assert.equal(actual._elvoraOrbitRole,'orbit-fallback-1');
    add('orbit-fallback-2',{_globalMenuButton:true},2);
    assert.deepEqual(left.map(x=>x.role??x),[kiwi,'orbit-fallback-0',activities]);
    assert.deepEqual(center.map(x=>x.role),['orbit-fallback-1','orbit-fallback-2']);
    console.log('ELVORA_ORBIT_SPLIT_GATE_OK');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
