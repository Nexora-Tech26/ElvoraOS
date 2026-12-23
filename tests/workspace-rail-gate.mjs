import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {workspaceRailLayout,workspaceWindow,adjacentWorkspace} from '../image/ubuntu/material-expressive/workspaces.mjs';
import {parseColor} from '../image/ubuntu/material-expressive/motion.mjs';
import {verticalBounds,verticalGeometry} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
for(const [w,h] of [[1920,1080],[1080,1920],[640,480],[480,640]]){
    const g=frameGeometry(w,h),l=workspaceRailLayout(g);
    if(!l)continue;
    assert(l.x>=0&&l.x+l.width<=g.inner.x);
    assert(l.y+l.height<=g.inner.y+g.inner.height);
    const lane={x:0,y:0,left:g.inner.x,top:g.inner.y,innerHeight:g.inner.height,radius:g.radius,workspaceReserved:l.reserved};
    const dock=verticalGeometry(lane);
    if(dock){const b=verticalBounds(lane,dock,dock.height);assert(b.y>=l.y+l.height);}
}
for(const count of [1,2,4,8,50])for(let i=0;i<count;i++){
    const v=workspaceWindow(count,i,4);
    assert(v.indices.includes(i));assert(v.indices.length+Number(v.overflow)<=4);
}
assert.equal(adjacentWorkspace(4,0,-1),null);
assert.equal(adjacentWorkspace(4,1,1),2);
class Actor{
    constructor(p={}){Object.assign(this,p);this.children=[];this.handlers=new Map();this.next=1;}
    set_position(x,y){this.x=x;this.y=y;}
    set_size(width,height){this.width=width;this.height=height;}
    set_style(style){this.style=style;}
    add_child(a){this.children.push(a);a.parent=this;}
    connect(n,f){const id=this.next++;this.handlers.set(id,[n,f]);return id;}
    disconnect(id){assert(this.handlers.delete(id));}
    emit(n,...args){for(const [name,f] of [...this.handlers.values()])if(n===name)f(this,...args);}
    destroy(){this.destroyed=true;for(const c of [...this.children])c.destroy();if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);this.handlers.clear();}
}
const manager=new Actor({n_workspaces:2,active:0});
manager.get_active_workspace_index=()=>manager.active;
manager.get_workspace_by_index=index=>({activate:time=>{assert.equal(time,123);manager.active=index;manager.emit('active-workspace-changed');}});
class Motion{
    constructor(actor){this.actor=actor;}
    cancel(){}
    retarget(){return false;}
    animate(_from,to,apply){apply(to);this.target=to;}
    dispose(){this.disposed=true;}
}
let overview=0;
const src=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/workspace-rail.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Rail=vm.runInNewContext(src+'\nWorkspaceRail',{St:{Widget:Actor,Button:Actor},Clutter:{Actor,FixedLayout:class{},ScrollDirection:{UP:0,DOWN:1,LEFT:2,RIGHT:3}},Main:{overview:{show(){overview++;}}},global:{workspace_manager:manager,get_current_time:()=>123},ActorMotion:Motion,workspaceRailLayout,workspaceWindow,adjacentWorkspace,parseColor});
const root=new Actor(),rail=new Rail(root,frameGeometry(1920,1080),'#211D29');
assert.equal(rail._buttons.length,2);
assert.match(rail._buttons[0].accessible_name,/active/);
rail._buttons[1].emit('clicked');assert.equal(manager.active,1);
assert(rail._marker.y>0);assert.match(rail._buttons[1].accessible_name,/active/);
manager.n_workspaces=9;manager.active=8;manager.emit('notify::n-workspaces');
assert(rail._buttons.some(b=>b._workspaceIndex===8));
assert(rail._buttons.every(b=>Number.isInteger(b._workspaceIndex)));assert.equal(overview,0);
rail._step(-1);assert.equal(manager.active,7);
rail.setColor('#E8DFF0');assert.match(rail._marker.style,/#574078/);
rail.destroy();assert.equal(root.children.length,0);assert.equal(manager.handlers.size,0);
console.log('ELVORA_WORKSPACE_RAIL_GATE_OK');
