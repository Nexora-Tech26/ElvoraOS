import assert from 'node:assert/strict';
import fs from 'node:fs';
import {expressiveShapes,morphIndicator,workspaceAperture,wavePoints} from '../image/ubuntu/material-expressive/part114-motion.mjs';
import {contour} from '../image/ubuntu/material-expressive/shapes.mjs';
for(const shape of expressiveShapes){
    assert.deepEqual(morphIndicator(0,shape),contour('ellipse',2,2));
    assert.deepEqual(morphIndicator(1,shape),contour('ellipse',2,2));
    for(const [w,h] of [[640,480],[1920,1080],[1080,1920]]){
        for(let i=0;i<=100;i++){
            const t=i/100,p=workspaceAperture(t,shape,w,h);
            assert(p.flat().every(Number.isFinite));
            if(i===50)assert(p.every(v=>v[0]===w/2&&v[1]===h/2));
        }
    }
}
for(const v of [0,.25,.5,1]){
    const p=wavePoints(200,v,.6);
    assert.equal(p[0][0],0);assert.equal(p.at(-1)[0],200*v);
    assert(p.every(([x,y])=>x>=0&&x<=200*v&&Math.abs(y)<=3.21));
}
const shell='image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/';
const slider=fs.readFileSync(shell+'wave-slider.js','utf8');
assert(slider.includes('extends Slider'));assert(slider.includes('enable_animations'));
const workspace=fs.readFileSync(shell+'workspace-transition.js','utf8');
assert(workspace.includes('active-workspace-changed'));assert(workspace.includes('reactive:false'));assert(workspace.includes('enable_animations'));
const greeter=fs.readFileSync('image/ubuntu/extensions/elvora-greeter@nexora-tech26/extension.js','utf8');
assert(greeter.includes('morphIndicator'));assert(greeter.includes('IsPresent'));assert(!greeter.includes('Gdm.Client'));
console.log('ELVORA_PART114_GATE_OK');
