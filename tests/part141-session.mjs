import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {monitorLayout} from '../image/ubuntu/material-expressive/monitor-layout.mjs';
import {workAreaPlan} from '../image/ubuntu/material-expressive/work-area.mjs';

const timers=new Map(), labels=new Set();
let next=1, modeChanged, light=false;
const mode={isLocked:false,isGreeter:false,
    connect(signal,fn){assert.equal(signal,'updated');modeChanged=fn;return 1;},
    disconnect(id){assert.equal(id,1);modeChanged=null;}};
const Main={sessionMode:mode,layoutManager:{},screenShield:{}};
const GLib={PRIORITY_DEFAULT:0,SOURCE_CONTINUE:true,
    timeout_add(_,ms,fn){const id=next++;timers.set(id,fn);return id;},
    source_remove(id){assert(timers.delete(id));},
    DateTime:{new_now_local:()=>({format:()=> 'Friday'})}};
class Label{
    constructor(props){assert.equal(props.reactive,false);labels.add(this);}
    set_style(style){this.style=style;}
    destroy(){assert(labels.delete(this));}
}
function load(id,name){
    const src=fs.readFileSync('image/ubuntu/extensions/elvora-'+id+'@nexora-tech26/extension.js','utf8')
        .replace(/^import .*;$/gm,'').replace('export default class','class');
    return vm.runInNewContext(src+'\n'+name,{Main,GLib,Extension:class{},St:{Label},
        Gio:{Settings:{new:()=>({get_string:()=>light?'prefer-light':'prefer-dark'})}}});
}
const Lock=load('lock-screen','LockScreen'), Greeter=load('greeter','ElvoraGreeter');
const lock=new Lock(), login=new Greeter();
login.enable();
assert(!login._box,'no GDM widget in a user session');
lock.enable();
const tick=()=>{assert.equal(timers.size,1);assert([...timers.values()][0]());};
for(let i=0;i<20;i++){
    mode.isLocked=true;
    Main.screenShield._dialog=null;
    modeChanged();modeChanged();tick();
    assert.equal(labels.size,0);
    const clock={add_child(child){this.child=child;}};
    Main.screenShield._dialog={_clock:clock};
    tick();
    const first=clock.child;
    tick();assert.equal(clock.child,first);
    light=!light;tick();
    assert.notEqual(clock.child,first);
    assert.equal(labels.size,1);
    mode.isGreeter=true;modeChanged();
    assert.equal(labels.size+timers.size,0);
    mode.isGreeter=mode.isLocked=false;modeChanged();
}
lock.disable();assert.equal(modeChanged,null);
const box={hide(){this.visible=false;},show(){this.visible=true;},
    set_position(x,y){this.x=x;this.y=y;}};
login._box=box;
const monitors=[
    {index:0,x:0,y:0,width:1920,height:1080,geometry_scale:1},
    {index:1,x:-1080,y:-280,width:1080,height:1920,geometry_scale:1.5},
    {index:2,x:1920,y:200,width:1280,height:720,geometry_scale:2}];
for(const primary of [...monitors,null,{width:640,height:480},monitors[0]]){
    Main.layoutManager.primaryMonitor=primary;login._position();
    if(!primary||primary.height<720){assert(!box.visible);continue;}
    const plan=monitorLayout(monitors,primary);
    assert.equal(plan.filter(item=>item.primary).length,1);
    assert.equal(plan[0].monitor,primary);
    assert(box.visible);
    assert(Math.abs(box.x+212-primary.x-primary.width/2)<=.5);
    assert(box.y>=primary.y&&box.y+130<=primary.y+primary.height);
    for(const entry of plan){
        const {area}=workAreaPlan(entry.monitor,entry.geometry);
        assert(area.width>0&&area.height>0);
    }
}
console.log('ELVORA_SESSION_REGRESSION_OK');
