import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry,traceFrame,frameColor} from '../image/ubuntu/material-expressive/frame.mjs';
import {attachmentLayout,traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
import {workAreaPlan} from '../image/ubuntu/material-expressive/work-area.mjs';
import {frameLane,publishFrameLanes,registerFramePanelAccess,closeTaskbarPreviews} from '../image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-state.mjs';
import {notchLayout} from '../image/ubuntu/material-expressive/notch-layout.mjs';
import {globalMenuLayout} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {systemMenuLayout} from '../image/ubuntu/material-expressive/system-menu-layout.mjs';
import {startLayout} from '../image/ubuntu/material-expressive/start-layout.mjs';
import {powerLayout} from '../image/ubuntu/material-expressive/power-layout.mjs';
import {mediaLayout} from '../image/ubuntu/material-expressive/media-layout.mjs';
import {notificationLayout} from '../image/ubuntu/material-expressive/notification-layout.mjs';
import {controlLayout} from '../image/ubuntu/material-expressive/control-layout.mjs';
import {calendarLayout} from '../image/ubuntu/material-expressive/calendar-layout.mjs';
import {workspaceRailLayout} from '../image/ubuntu/material-expressive/workspaces.mjs';
import {monitorLayout} from '../image/ubuntu/material-expressive/monitor-layout.mjs';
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
const root=new Actor(), windows=new Actor(), panel=new Actor({visible:true});
root.add_child(windows);root.add_child(panel);
const firstMonitor={index:0,x:0,y:0,width:1920,height:1080,geometry_scale:1,inFullscreen:false};
const layout=Object.assign(new Signals(),{uiGroup:root,panelBox:panel,primaryMonitor:firstMonitor,monitors:[firstMonitor]});
const tracked=new Map();
layout.addChrome=(actor,params)=>{root.add_child(actor);tracked.set(actor,params);};
layout.removeChrome=actor=>{
    assert(tracked.delete(actor));root.children.splice(root.children.indexOf(actor),1);actor.parent=null;
};
const mode=Object.assign(new Signals(),{hasWindows:true,isLocked:false,isGreeter:false});
const overview=Object.assign(new Signals(),{visible:false});
const display=new Signals(),settings=new Signals(),watch=new Signals();
let choice='prefer-dark';settings.get_string=()=>choice;settings.get_boolean=()=>false;
watch.cancel=()=>watch.cancelled=true;
const Gio={Settings:{new:()=>settings},File:{new_for_path:()=>({monitor_directory:()=>watch})},FileMonitorFlags:{WATCH_MOVES:1}};
const idle=new Map();let idleId=1;
const GLib={PRIORITY_DEFAULT_IDLE:0,SOURCE_REMOVE:false,idle_add(_p,fn){const id=idleId++;idle.set(id,fn);return id;},source_remove(id){idle.delete(id);},get_user_state_dir:()=>'/state',build_filenamev:p=>p.join('/'),mkdir_with_parents:()=>0,file_get_contents:()=>[false,[]]};
class ActorMotion {
    color(_from,to,apply){apply(to);}
    animate(_from,to,apply){apply(to);}
    retarget(){return false;}
    finish(){}
    cancel(){}
    dispose(){this.disposed=true;}
}
const attachmentSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/attached-panel.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const AttachedPanel=vm.runInNewContext(attachmentSource+'\nAttachedPanel',{St:{DrawingArea:Actor},ActorMotion,parseColor,attachmentLayout,traceAttachment});
const reservationSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/work-area-reservation.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const WorkAreaReservation=vm.runInNewContext(reservationSource+'\nWorkAreaReservation',{Clutter:{Actor},Main:{layoutManager:layout},workAreaPlan,console});
class WorkspaceRail{
    constructor(parent,geometry,color){this.parent=parent;this.layout=workspaceRailLayout(geometry);this.color=color;}
    setColor(color){this.color=color;}
    destroy(){this.destroyed=true;}
}
class CalendarRail{
    constructor(parent,geometry,color){this.parent=parent;this.layout=calendarLayout(geometry);this.color=color;}
    setColor(color){this.color=color;}
    close(){}
    destroy(){this.destroyed=true;}
}
class ControlCenter extends CalendarRail{constructor(parent,geometry,color){super(parent,geometry,color);this.layout=controlLayout(geometry);}}
class NotificationCenter extends CalendarRail{constructor(parent,geometry,color){super(parent,geometry,color);this.layout=notificationLayout(geometry);}}
class MediaPanel extends CalendarRail{constructor(parent,geometry,color){super(parent,geometry,color);this.layout=mediaLayout(geometry);}}
class PowerPanel extends CalendarRail{constructor(parent,geometry,color){super(parent,geometry,color);this.layout=powerLayout(geometry);}}
class StartPanel extends CalendarRail{constructor(parent,geometry,color){super(parent,geometry,color);this.layout=startLayout(geometry);}}
class SystemMenu extends CalendarRail{constructor(parent,geometry,color,monitor){super(parent,geometry,color);this.layout=systemMenuLayout(geometry);this.monitor=monitor;}sync(v){this.visible=v;}updateMonitor(m){this.monitor=m;}}
class GlobalMenu extends SystemMenu{}
class DynamicNotch extends SystemMenu{}
class NotchTimer{destroy(){this.destroyed=true;}}
class SuperLease{acquire(){this.active=true;}release(){this.active=false;}}
class NativeClockLease{sync(actor){this.release();this.actor=actor;if(actor)actor.hide();}release(){this.actor?.show();this.actor=null;}}
const kiwi=new Actor({visible:true});
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-renderer.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const FrameRenderer=vm.runInNewContext(source+'\nFrameRenderer',{
    Clutter:{Actor,FixedLayout:class{}},St:{Widget:Actor,DrawingArea:Actor,Button:Actor},Gio,GLib,
    Main:{layoutManager:layout,sessionMode:mode,overview,panel:{statusArea:{KiwiMenuButton:{container:kiwi}}}},global:{window_group:windows,display},
    ActorMotion,AttachedPanel,WorkAreaReservation,CalendarRail,calendarLayout,ControlCenter,controlLayout,NotificationCenter,notificationLayout,MediaPanel,mediaLayout,PowerPanel,powerLayout,StartPanel,startLayout,SystemMenu,systemMenuLayout,GlobalMenu,globalMenuLayout,DynamicNotch,notchLayout,NotchTimer,SuperLease,NativeClockLease,WorkspaceRail,workspaceRailLayout,publishFrameLanes,registerFramePanelAccess,closeTaskbarPreviews,monitorLayout,traceFrame,frameColor,parseColor,console});
const frame=new FrameRenderer();frame.start();
const primary=()=>[...frame._frames.values()].find(f=>f._monitor.index===layout.primaryMonitor?.index);
const frameFor=index=>[...frame._frames.values()].find(f=>f._monitor.index===index);
assert.equal(root.children.length,7);
let screen=primary();
assert.equal(root.children[1],screen._root);
assert.equal(screen._root.visible,true);
assert.equal(screen._root.reactive,false);
assert.equal(tracked.size,4);
assert([...tracked.values()].every(p=>p.affectsStruts===true&&p.trackFullscreen===false));
assert.equal(screen._areas.length,4);
assert(screen._areas.every(a=>a.reactive===false&&a.can_focus===false));
const original=screen._root;
assert.equal(screen._preview,null);
assert(frameLane(firstMonitor).workspaceReserved>0);
const firstRail=screen._workspaces;
const firstNotch=screen._notch;assert(firstNotch?.visible);
const firstGlobalMenu=screen._globalMenu;assert(firstGlobalMenu?.visible);
const firstSystemMenu=screen._systemMenu;assert(firstSystemMenu?.visible);assert(!kiwi.visible);assert(!panel.visible);
assert(frameLane(firstMonitor).calendarReserved>0);
const firstCalendar=screen._calendar;
const firstMedia=screen._media;assert(firstMedia);const firstPower=screen._power;assert(firstPower);const firstStart=screen._start;assert(firstStart);assert(frame._superLease.active);assert(frameLane(firstMonitor).startReady);
const firstControl=screen._control;assert(frameLane(firstMonitor).controlReserved>frameLane(firstMonitor).calendarReserved);
screen._attached.show({edge:'left'});
const previewArea=screen._attached._area;
mode.isLocked=true;mode.emit('updated');assert.equal(original.visible,false);assert(kiwi.visible);assert(panel.visible);assert(!firstSystemMenu.visible);
assert.equal(tracked.size,0);
assert(previewArea.destroyed);assert.equal(frameLane(firstMonitor),null);
mode.isLocked=false;mode.emit('updated');assert.equal(original.visible,true);
assert.equal(tracked.size,4);
const stableStruts=[...tracked.keys()];
overview.visible=true;overview.emit('showing');assert.equal(original.visible,false);
overview.visible=false;overview.emit('hidden');assert.equal(original.visible,true);
layout.primaryMonitor.inFullscreen=true;display.emit('in-fullscreen-changed');assert.equal(original.visible,false);
assert.deepEqual([...tracked.keys()],stableStruts);
layout.primaryMonitor.inFullscreen=false;display.emit('in-fullscreen-changed');assert.equal(original.visible,true);
choice='default';settings.emit('changed::color-scheme');assert.equal(screen._color,tokens.palette.light.frame);
assert(screen._areas.every(a=>a.repainted));

// Add a portrait 125% output. Existing geometry and animation state survive.
const second={index:1,x:-864,y:0,width:864,height:1536,geometry_scale:1.25,inFullscreen:false};
layout.monitors=[firstMonitor,second];layout.emit('monitors-changed');
assert.equal(frame._frames.size,2);assert.equal(tracked.size,8);assert.equal(root.children.length,12);
assert.equal(primary(),screen);assert(!original.destroyed);
const secondary=frameFor(1),secondaryRoot=secondary._root;
assert.equal(secondaryRoot.x,-864);assert.equal(secondaryRoot.width,864);assert.equal(secondaryRoot.height,1536);
assert.equal(secondary._preview,null);assert.equal(secondary._media,null);assert.equal(secondary._power,null);
second.inFullscreen=true;display.emit('in-fullscreen-changed');
assert.equal(secondaryRoot.visible,false);assert.equal(original.visible,true);assert.equal(tracked.size,8);
second.inFullscreen=false;display.emit('in-fullscreen-changed');assert(secondaryRoot.visible);
// Recreated Monitor objects with same logical rect/scale keep actors but
// update their fullscreen reference; switching primary moves just preview.

const refreshed={...second};layout.monitors=[{...firstMonitor},refreshed];layout.primaryMonitor=refreshed;
layout.emit('monitors-changed');
assert.equal(frameFor(0),screen);assert.equal(frameFor(1),secondary);
assert.equal(screen._preview,null);assert.equal(secondary._preview,null);
assert(firstNotch.destroyed);assert.equal(screen._notch,null);assert(secondary._notch?.visible);
assert(firstGlobalMenu.destroyed);assert.equal(screen._globalMenu,null);assert(secondary._globalMenu?.visible);
assert(firstSystemMenu.destroyed);assert.equal(screen._systemMenu,null);assert(secondary._systemMenu?.visible);assert(!kiwi.visible);
assert(firstStart.destroyed);assert.equal(screen._start,null);assert(secondary._start);assert(firstPower.destroyed);assert.equal(screen._power,null);assert(secondary._power);assert(firstMedia.destroyed);assert.equal(screen._media,null);assert(secondary._media);
assert(firstRail.destroyed);assert(firstCalendar.destroyed);assert(firstControl.destroyed);assert(secondary._control);assert.equal(screen._workspaces,null);assert(secondary._workspaces);
refreshed.inFullscreen=true;display.emit('in-fullscreen-changed');assert.equal(secondaryRoot.visible,false);
refreshed.inFullscreen=false;display.emit('in-fullscreen-changed');
// Change density only: recreate target resource and struts, not other view.
const scaled={...refreshed,geometry_scale:1.5};
layout.monitors=[layout.monitors[0],scaled];layout.primaryMonitor=scaled;layout.emit('monitors-changed');
assert(secondaryRoot.destroyed);assert.equal(frameFor(0),screen);assert.equal(tracked.size,8);
const newSecondary=frameFor(1);
assert.equal(newSecondary._root.width,864);
// One monitor registration fails on hotplug; other monitor stays functional.
const realAdd=layout.addChrome;
let attempts=0;
layout.addChrome=(actor,params)=>{if(++attempts===3)throw new Error('injected registration failure');realAdd(actor,params);};
const third={index:2,x:1920,y:0,width:1600,height:900,geometry_scale:2,inFullscreen:false};
layout.monitors=[...layout.monitors,third];layout.emit('monitors-changed');
assert.equal(frame._frames.size,2);assert.equal(tracked.size,8);
assert.equal(frameFor(0),screen);assert.equal(frameFor(1),newSecondary);
layout.addChrome=realAdd;layout.emit('monitors-changed');assert.equal(tracked.size,12);
assert.equal(frame._frames.size,3);
// Unplug primary and secondary while the third remains. No stale reservations.
layout.monitors=[third];layout.primaryMonitor=third;layout.emit('monitors-changed');
assert(original.destroyed);assert(stableStruts.every(a=>a.destroyed));
assert.equal(frame._frames.size,1);assert.equal(tracked.size,4);assert(frameLane(third));
layout.monitors=[];layout.primaryMonitor=null;layout.emit('monitors-changed');
assert.equal(frame._frames.size,0);assert.equal(root.children.length,2);assert.equal(tracked.size,0);
layout.monitors=[firstMonitor];layout.primaryMonitor=firstMonitor;layout.emit('monitors-changed');
assert.equal(tracked.size,4);
// Repaint failure is deferred until outside the render callback.
const bad=primary();bad._areas[0].emit('repaint');
assert.equal(frame._frames.size,1);assert.equal(idle.size,1);
for(const [id,fn] of [...idle]){idle.delete(id);fn();}
assert.equal(frame._frames.size,0);assert.equal(tracked.size,0);
layout.emit('monitors-changed');assert.equal(tracked.size,4);
frame.stop();assert(frame._notchTimer.destroyed);assert(kiwi.visible);assert.equal(frameLane(firstMonitor),null);assert.equal(idle.size,0);assert.equal(root.children.length,2);assert.equal(tracked.size,0);
for(const object of [layout,mode,overview,display,settings,watch])assert.equal(object.handlers.size,0);
assert(watch.cancelled);
console.log('ELVORA_FRAME_RENDERER_GATE_OK');
