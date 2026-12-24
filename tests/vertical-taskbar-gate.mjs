import assert from 'node:assert/strict';
import fs from 'node:fs';
import {verticalGeometry,verticalBounds,selectApps} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
import {frameLane,publishFrameLanes,subscribeFrameLanes} from '../image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-state.mjs';
let notifications=0;const unsubscribe=subscribeFrameLanes(()=>notifications++);
for(const [width,height,left] of [[1920,1080,64],[1080,1920,64],[640,480,64],[480,640,48]]){
    const lane={index:0,x:100,y:50,width,height,left,top:40,innerHeight:height-52,radius:24};
    publishFrameLanes([lane]);assert(frameLane(lane));
    const g=verticalGeometry(lane,{},{});assert(g);
    assert(g.width<lane.left);assert(g.capacity>=1);
    const b=verticalBounds(lane,g,g.height);
    assert(b.x>=lane.x&&b.x+b.width<=lane.x+lane.left);
    assert(b.y>=lane.y+lane.top&&b.y+b.height<=lane.y+lane.top+lane.innerHeight);
    const selection=selectApps(['a','b'],['a','c','d','e'],'e',g.capacity);
    assert(selection.ids.length<=g.capacity);
    publishFrameLanes([lane]);
}
assert.equal(notifications,4);publishFrameLanes([]);assert.equal(notifications,5);unsubscribe();
assert.equal(verticalGeometry({left:20,innerHeight:100,radius:8}),null);
assert.equal(frameLane({index:0}),null);
const src=fs.readFileSync('image/ubuntu/extensions/elvora-launcher@nexora-tech26/extension.js','utf8');
assert(src.includes('this._vertical &&')&&src.includes('affectsStruts: !this._vertical'));
assert(src.includes('this._vertical?St.Side.LEFT:St.Side.BOTTOM'));
assert(src.includes('this._vertical?button.y+button.height/2'));
assert(src.includes('this._laneUnsubscribe?.()'));
assert(src.includes('vertical??geometry('));
console.log('ELVORA_VERTICAL_TASKBAR_GATE_OK');
for(const innerHeight of [668,716,848,1028]){
    const rail=verticalGeometry({left:64,radius:20,innerHeight,workspaceReserved:152,notificationReserved:182},{},{launcher:false,apps:true,folders:true});
    assert(rail.capacity>=7 && rail.height<=rail.available);
    assert(rail.icon+6<=rail.button);
}
