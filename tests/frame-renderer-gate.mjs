import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry,traceFrame,frameColor} from '../image/ubuntu/material-expressive/frame.mjs';
import {attachmentLayout,traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
import {workAreaPlan} from '../image/ubuntu/material-expressive/work-area.mjs';
import {parseColor} from '../image/ubuntu/material-expressive/motion.mjs';
import {tokens} from '../image/ubuntu/material-expressive/foundation.mjs';

for (const [w,h] of [[1920,1080],[3840,2160],[1440,900],[640,480],[320,240],[160,120],[1080,1920]]) {
    const g=frameGeometry(w,h),{inner,slices,radius}=g;
    assert(inner.x> w-inner.x-inner.width);
    assert(inner.y> h-inner.y-inner.height);
    assert(radius>0);
    for(const a of slices){
        assert(a.width>0&&a.height>0&&a.x>=0&&a.y>=0&&a.x+a.width<=w&&a.y+a.height<=h);
        for(const b of slices)if(a!==b)
            assert(Math.min(a.x+a.width,b.x+b.width)<=Math.max(a.x,b.x)||
                Math.min(a.y+a.height,b.y+b.height)<=Math.max(a.y,b.y));
    }
    const area=slices.reduce((sum,s)=>sum+s.width*s.height,0);
    assert(area<w*h/2,'avoid full-screen backing texture');
    const order=[];
    traceFrame(new Proxy({}, {get:(_,key)=>(...args)=>{assert(args.every(Number.isFinite));order.push(key);}}),g);
    assert.deepEqual(order,['rectangle','moveTo','curveTo','lineTo','curveTo','lineTo','curveTo','lineTo','curveTo','closePath']);
}
assert.equal(frameGeometry(10,10),null);
assert.equal(frameGeometry(NaN,1000),null);
assert.equal(frameColor(null,'dark'),tokens.palette.dark.frame);
assert.equal(frameColor({version:1,mode:'light',active:{frame:'#123abc'}},'light'),'#123ABC');
assert.equal(frameColor({version:1,mode:'dark',active:{frame:'url(x)'}},'dark'),tokens.palette.dark.frame);
assert.equal(frameColor({version:1,mode:'dark',active:{frame:'#123abc'}},'light'),tokens.palette.light.frame);

class Signals {
    constructor(){this.handlers=new Map();this.next=1;}
    connect(signal,fn){const id=this.next++;this.handlers.set(id,[signal,fn]);return id;}
    disconnect(id){assert(this.handlers.delete(id));}
    emit(signal,...args){for(const [s,fn] of [...this.handlers.values()])if(s===signal)fn(this,...args);}
}
class Actor extends Signals {
    constructor(props={}){super();Object.assign(this,props);this.children=[];this.destroyed=false;}
    set_position(x,y){this.x=x;this.y=y;}
    set_size(width,height){this.width=width;this.height=height;}
    add_child(a){a.parent=this;this.children.push(a);}
    insert_child_above(a,b){assert(this.children.includes(b));a.parent=this;this.children.splice(this.children.indexOf(b)+1,0,a);}
    get_parent(){return this.parent;}
    destroy(){this.destroyed=true;for(const child of [...this.children])child.destroy();if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);this.handlers.clear();}
    queue_repaint(){this.repainted=true;}
    set_style(style){this.style=style;}
    show(){this.visible=true;}
    hide(){this.visible=false;}
}
const root=new Actor(), windows=new Actor(), panel=new Actor();
root.add_child(windows);root.add_child(panel);
const layout=Object.assign(new Signals(),{uiGroup:root,primaryMonitor:{x:0,y:0,width:1920,height:1080,inFullscreen:false}});
const tracked=new Map();
layout.addChrome=(actor,params)=>{root.add_child(actor);tracked.set(actor,params);};
layout.removeChrome=actor=>{
    assert(tracked.delete(actor));root.children.splice(root.children.indexOf(actor),1);actor.parent=null;
};
const mode=Object.assign(new Signals(),{hasWindows:true,isLocked:false,isGreeter:false});
const overview=Object.assign(new Signals(),{visible:false});
const display=new Signals(),settings=new Signals(),watch=new Signals();
let choice='prefer-dark';settings.get_string=()=>choice;
watch.cancel=()=>watch.cancelled=true;
const Gio={Settings:{new:()=>settings},File:{new_for_path:()=>({monitor_directory:()=>watch})},FileMonitorFlags:{WATCH_MOVES:1}};
const GLib={get_user_state_dir:()=>'/state',build_filenamev:p=>p.join('/'),mkdir_with_parents:()=>0,file_get_contents:()=>[false,[]]};
class ActorMotion {
    color(_from,to,apply){apply(to);}
    animate(_from,to,apply){apply(to);}
    retarget(){return false;}
    dispose(){this.disposed=true;}
}
const attachmentSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/attached-panel.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const AttachedPanel=vm.runInNewContext(attachmentSource+'\nAttachedPanel',{St:{DrawingArea:Actor},ActorMotion,parseColor,attachmentLayout,traceAttachment});
const reservationSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/work-area-reservation.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const WorkAreaReservation=vm.runInNewContext(reservationSource+'\nWorkAreaReservation',{Clutter:{Actor},Main:{layoutManager:layout},workAreaPlan,console});
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-renderer.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const FrameRenderer=vm.runInNewContext(source+'\nFrameRenderer',{
    Clutter:{Actor,FixedLayout:class{}},St:{DrawingArea:Actor,Button:Actor},Gio,GLib,
    Main:{layoutManager:layout,sessionMode:mode,overview},global:{window_group:windows,display},
    ActorMotion,AttachedPanel,WorkAreaReservation,frameGeometry,traceFrame,frameColor,parseColor,console});
const frame=new FrameRenderer();frame.start();
assert.equal(root.children.length,7);
assert.equal(root.children[1],frame._root);
assert.equal(frame._root.visible,true);
assert.equal(frame._root.reactive,false);
assert.equal(tracked.size,4);
assert([...tracked.values()].every(p=>p.affectsStruts===true&&p.trackFullscreen===false));
assert.equal(frame._areas.length,4);
assert(frame._areas.every(a=>a.reactive===false&&a.can_focus===false));
const original=frame._root;
assert.equal(frame._preview.reactive,true);
assert.equal(frame._preview.can_focus,true);
frame._preview.emit('clicked');
assert.equal(frame._attached.open,true);
assert.equal(frame._attached._progress,1);
assert.equal(frame._attached._area.reactive,false);
frame._preview.emit('clicked');
assert.equal(frame._attached.open,false);
assert.equal(frame._attached._progress,0);
frame._preview.emit('clicked');
const previewArea=frame._attached._area;
mode.isLocked=true;mode.emit('updated');assert.equal(original.visible,false);
assert.equal(tracked.size,0);
assert(previewArea.destroyed);assert.equal(frame._preview.checked,false);
mode.isLocked=false;mode.emit('updated');assert.equal(original.visible,true);
assert.equal(tracked.size,4);
const stableStruts=[...tracked.keys()];
overview.visible=true;overview.emit('showing');assert.equal(original.visible,false);
overview.visible=false;overview.emit('hidden');assert.equal(original.visible,true);
layout.primaryMonitor.inFullscreen=true;display.emit('in-fullscreen-changed');assert.equal(original.visible,false);
assert.deepEqual([...tracked.keys()],stableStruts);
layout.primaryMonitor.inFullscreen=false;display.emit('in-fullscreen-changed');assert.equal(original.visible,true);
choice='default';settings.emit('changed::color-scheme');assert.equal(frame._color,tokens.palette.light.frame);
assert(frame._areas.every(a=>a.repainted));
layout.primaryMonitor={x:-1440,y:0,width:1440,height:900,inFullscreen:false};layout.emit('monitors-changed');
assert(original.destroyed);assert.equal(frame._root.x,-1440);assert.equal(root.children.length,7);
assert(stableStruts.every(a=>a.destroyed));
layout.primaryMonitor=null;layout.emit('monitors-changed');assert.equal(root.children.length,2);
assert.equal(tracked.size,0);
// Failure in the third native registration must remove the two registered
// actors and the incomplete actor, then hide the frame (legacy fallback).
layout.primaryMonitor={x:0,y:0,width:1920,height:1080,inFullscreen:false};
const realAdd=layout.addChrome;
let attempts=0;
layout.addChrome=(actor,params)=>{if(++attempts===3)throw new Error('injected registration failure');realAdd(actor,params);};
layout.emit('monitors-changed');
assert.equal(frame._root,null);assert.equal(tracked.size,0);assert.equal(root.children.length,2);
layout.addChrome=realAdd;layout.emit('monitors-changed');
assert.equal(tracked.size,4);
frame.stop();assert.equal(root.children.length,2);assert.equal(tracked.size,0);
for(const object of [layout,mode,overview,display,settings,watch])assert.equal(object.handlers.size,0);
assert(watch.cancelled);
console.log('ELVORA_FRAME_RENDERER_GATE_OK');
