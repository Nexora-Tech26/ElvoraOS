import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {workAreaPlan} from '../image/ubuntu/material-expressive/work-area.mjs';

// Match GNOME Shell 50's native full-span strut side selection.
function side(m,r){
    if(r.x<=m.x&&r.x+r.width>=m.x+m.width)
        return r.y<=m.y?'top':r.y+r.height>=m.y+m.height?'bottom':null;
    if(r.y<=m.y&&r.y+r.height>=m.y+m.height)
        return r.x<=m.x?'left':r.x+r.width>=m.x+m.width?'right':null;
    return null;
}
for(const [x,y,width,height] of [[0,0,1920,1080],[3200,0,3840,2160],[0,900,1440,900],
    [-1440,0,1440,900],[0,0,320,240],[0,0,160,120],[0,0,1080,1920]]){
    const m={x,y,width,height},g=frameGeometry(width,height),p=workAreaPlan(m,g);
    assert(p);assert(p.safe>0);assert.equal(p.struts.length,4);
    for(const r of p.struts){
        assert.equal(side(m,r),r.edge);
        assert(r.x>=x&&r.y>=y&&r.x+r.width<=x+width&&r.y+r.height<=y+height);
        assert(r.width>0&&r.height>0);
    }
    const a=p.area,i=g.inner,r=g.radius,s=p.safe;
    assert.equal(a.x,x+i.x+s+6);assert.equal(a.y,y+i.y+s);
    assert.equal(a.width,i.width-s-p.rightSafe-12);assert.equal(a.height,i.height-s-p.bottomSafe);
    assert(p.rightSafe>=s&&p.bottomSafe>=s);
    // Each work-area corner fits inside the curved opening.
    assert(Math.hypot(r-s,r-s)<=r+1e-8);
    const top=p.struts.find(r=>r.edge==='top'),left=p.struts.find(r=>r.edge==='left');
    const right=p.struts.find(r=>r.edge==='right'),bottom=p.struts.find(r=>r.edge==='bottom');
    assert.equal(a.x,left.x+left.width);assert.equal(a.y,top.y+top.height);
    assert.equal(a.x+a.width,right.x);assert.equal(a.y+a.height,bottom.y);
}
assert.equal(workAreaPlan(null),null);
assert.equal(workAreaPlan({x:0,y:0,width:20,height:30}),null);
assert.equal(workAreaPlan({x:NaN,y:0,width:1920,height:1080}),null);
const m={x:0,y:0,width:1920,height:1080};
assert.equal(workAreaPlan(m,frameGeometry(800,600)),null);

// Lifecycle with foreign native panel/dock reservations already present.
const group={},nativePanel={name:'native-panel'},nativeDock={name:'native-dock'};
const tracked=new Map([[nativePanel,{}],[nativeDock,{}]]);
const created=[];
class Actor{
    constructor(props){Object.assign(this,props);created.push(this);}
    set_position(x,y){this.x=x;this.y=y;}
    set_size(width,height){this.width=width;this.height=height;}
    get_parent(){return this.parent;}
    destroy(){this.destroyed=true;tracked.delete(this);this.parent=null;}
}
const layout={
    uiGroup:group,
    addChrome(actor,params){actor.parent=group;tracked.set(actor,params);},
    removeChrome(actor){assert(tracked.delete(actor));actor.parent=null;}
};
const code=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/work-area-reservation.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const WorkAreaReservation=vm.runInNewContext(code+'\nWorkAreaReservation',{Clutter:{Actor},Main:{layoutManager:layout},workAreaPlan,console});
const res=new WorkAreaReservation(m,frameGeometry(m.width,m.height));
assert(!res.active);res.sync(true);assert(res.active);assert.equal(tracked.size,6);
assert(created.every(a=>a.reactive===false&&a.visible===true&&a.opacity===0));
assert(created.every(a=>tracked.get(a).affectsStruts===true&&tracked.get(a).trackFullscreen===false));
res.sync(true);assert.equal(created.length,4);
res.sync(false);assert(!res.active);assert.equal(tracked.size,2);assert(created.every(a=>a.destroyed));
res.sync(false);res.sync(true);assert.equal(tracked.size,6);
res.destroy();res.destroy();assert.deepEqual([...tracked.keys()],[nativePanel,nativeDock]);
// Simulate error after a partially successful addChrome (already parented).
const original=layout.addChrome;
let n=0;layout.addChrome=(actor,params)=>{original(actor,params);if(++n===3)throw new Error('late failure');};
assert.throws(()=>res.sync(true),/late failure/);
assert(!res.active);assert.deepEqual([...tracked.keys()],[nativePanel,nativeDock]);
assert(created.every(a=>a.destroyed));
layout.addChrome=original;res.sync(true);res.destroy();
assert.deepEqual([...tracked.keys()],[nativePanel,nativeDock]);
console.log('ELVORA_WORK_AREA_GATE_OK');
