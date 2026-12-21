import assert from 'node:assert/strict';
import {monitorLayout} from '../image/ubuntu/material-expressive/monitor-layout.mjs';
import {workAreaPlan} from '../image/ubuntu/material-expressive/work-area.mjs';
const m=(index,x,y,width,height,geometry_scale)=>({index,x,y,width,height,geometry_scale});
const a=m(0,0,0,1920,1080,1),b=m(1,-1440,-200,1440,900,1.25),c=m(2,0,1080,1080,1920,2);
const plan=monitorLayout([a,b,c],b);
assert.equal(plan.length,3);assert.equal(plan[0].monitor,b);assert.equal(plan.filter(e=>e.primary).length,1);
for(const entry of plan){
    const monitor=entry.monitor,g=entry.geometry,area=workAreaPlan(monitor,g);
    assert.equal(g.width,monitor.width);assert.equal(g.height,monitor.height);
    assert.equal(entry.scale,monitor.geometry_scale);
    assert(area.area.x>=monitor.x&&area.area.y>=monitor.y);
    assert(area.area.x+area.area.width<=monitor.x+monitor.width);
    assert(area.area.y+area.area.height<=monitor.y+monitor.height);
}
assert.equal(plan.find(e=>e.monitor===c).orientation,'portrait');
assert.equal(plan.find(e=>e.monitor===a).orientation,'landscape');
for(const scale of [1,1.25,1.5,1.75,2,2.5,3]){
    const [entry]=monitorLayout([m(0,0,0,1920,1080,scale)],a);
    assert.deepEqual(entry.geometry,plan.find(e=>e.monitor===a).geometry,'do not multiply logical geometry');
    assert.equal(entry.scale,scale);
}
const [left]=monitorLayout([a],a);
const [changed]=monitorLayout([{...a,geometry_scale:1.25}],a);
assert.notEqual(left.key,changed.key);
assert.equal(monitorLayout([{...a,index:4}],null)[0].key,left.key,'index reordering not physical geometry');
const mirror={...a,index:5};
const mirrored=monitorLayout([a,mirror],mirror);
assert.equal(mirrored.length,1);assert.equal(mirrored[0].monitor,mirror);
assert.equal(monitorLayout([a,m(6,100,100,800,600,1)],a).length,1);
assert.equal(monitorLayout([null,m(6,0,0,1,1,1),m(7,NaN,0,1920,1000,1)],null).length,0);
assert.equal(monitorLayout([],null).length,0);
assert.equal(monitorLayout([m(0,0,0,800,800,NaN)],null)[0].scale,1);
assert.equal(monitorLayout([m(0,0,0,800,800,NaN)],null)[0].orientation,'square');
console.log('ELVORA_MONITOR_LAYOUT_GATE_OK');
