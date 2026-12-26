import {attachmentLayout} from '../image/ubuntu/material-expressive/attachment.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {calendarLayout} from '../image/ubuntu/material-expressive/calendar-layout.mjs';
import {controlLayout,controlSpec,radioState} from '../image/ubuntu/material-expressive/control-layout.mjs';
import {verticalBounds,verticalGeometry} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
import {parseColor} from '../image/ubuntu/material-expressive/motion.mjs';
const prefix='image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/';
const load=(file,name,globals)=>vm.runInNewContext(fs.readFileSync(prefix+file,'utf8').replace(/^import .*;$/gm,'').replace('export class','class')+'\n'+name,{console,...globals});
for(const [w,h] of [[1920,1080],[1080,1920],[1280,720],[640,480]]){
    const g=frameGeometry(w,h),l=controlLayout(g);if(!l)continue;
    assert(l.button.x+l.button.width<=g.inner.x);
    assert(l.content.x>=g.inner.x+g.inner.width/2||w<900);
    assert(l.content.y+l.content.height<=g.inner.y+g.inner.height);
    const c=calendarLayout(g);if(c)assert(l.button.y+l.button.height<c.button.y);
    const lane={x:0,y:0,left:g.inner.x,top:g.inner.y,innerHeight:g.inner.height,radius:g.radius,calendarReserved:c?.reserved,controlReserved:l.reserved,workspaceReserved:144};
    const dock=verticalGeometry(lane);if(dock){const b=verticalBounds(lane,dock,dock.height);assert(b.y+b.height<=l.button.y);}
}
assert.equal(controlLayout(frameGeometry(320,240)),null);
assert(!radioState({available:false,active:true,blocked:false}).interactive);
assert(!radioState({available:true,active:true,blocked:true}).active);
assert(!radioState({available:true,active:false,blocked:false,busy:true}).interactive);
assert.deepEqual(radioState({available:true,active:true,blocked:false}),{active:true,interactive:true,subtitle:'On'});

class Actor{
 constructor(props={}){Object.assign(this,props);this.handlers=new Map();this.next=1;this.children=[];this.classes=new Set();}
 connect(s,f){const id=this.next++;this.handlers.set(id,[s,f]);return id;}
 disconnect(id){assert(this.handlers.delete(id));}
 emit(s,...a){for(const [name,f] of [...this.handlers.values()])if(name===s)f(this,...a);}
 set_position(x,y){this.x=x;this.y=y;}set_size(w,h){this.width=w;this.height=h;}
 set_style(s){this.style=s;} add_child(a){this.children.push(a);a.parent=this;}
 set_child(a){this.add_child(a);} set_child_above_sibling(){}
 add_style_class_name(c){this.classes.add(c);}remove_style_class_name(c){this.classes.delete(c);}
 contains(a){return a===this||this.children.some(c=>c.contains(a));}
 grab_key_focus(){focus=this;}
 destroy(){for(const c of [...this.children])c.destroy();if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);this.handlers.clear();}
}
let focus=null,calls=[],updates=0;
const settings=new Actor();settings.is_writable=()=>true;settings.get_string=()=>settings.value??'default';settings.set_string=(_k,v)=>{settings.value=v;return true;};
const nm=new Actor();Object.assign(nm,{nm_running:true,wireless_enabled:true,wireless_hardware_enabled:true,get_devices:()=>[{get_device_type:()=>2}]});
const bt=new Actor();bt.default_adapter_powered=false;
const rf=new Actor();rf.get_name_owner=()=>':1.2';rf.get_cached_property=n=>({deep_unpack:()=>n==='BluetoothHasAirplaneMode'});
let proxyCallback;
const fakeConnection={call(...args){calls.push(args);},call_finish(r){if(r instanceof Error)throw r;}};
const Gio={Cancellable:class{cancel(){this.cancelled=true;}},Settings:{new:()=>settings},DBus:{system:fakeConnection,session:fakeConnection},DBusCallFlags:{NONE:0},BusType:{SESSION:0},DBusProxyFlags:{NONE:0},DBusProxy:{new_for_bus(...args){proxyCallback=args.at(-1);},new_for_bus_finish:()=>rf}};
const Backend=load('control-backend.js','ControlBackend',{Gio,GLib:{Variant:class{constructor(type,value){this.type=type;this.value=value;}}},NM:{Client:{new_async:async()=>nm},DeviceType:{WIFI:2}},GnomeBluetooth:{Client:class{constructor(){return bt;}}},radioState});
const backend=new Backend(()=>updates++);
await new Promise(resolve=>setImmediate(resolve));proxyCallback(null,{});assert(backend.state('wifi').active);assert(backend.state('bluetooth').interactive);
backend.toggle('wifi');assert(!backend.state('wifi').interactive);assert.equal(calls.length,1);assert.equal(calls[0][4].value[1],'WirelessEnabled');assert.equal(calls[0][4].value[2].value,false);
calls[0].at(-1)(fakeConnection,new Error('denied'));assert.equal(backend.state('wifi').subtitle,'Operation failed');
backend.toggle('bluetooth');assert.equal(calls[1][4].value[1],'BluetoothAirplaneMode');calls[1].at(-1)(fakeConnection,{});assert(bt.default_adapter_powered);
backend.toggle('dark');assert.equal(settings.value,'prefer-dark');assert(backend.state('dark').active);
nm.wireless_hardware_enabled=false;assert(!backend.state('wifi').interactive);
const count=calls.length;backend.toggle('wifi');assert.equal(calls.length,count);backend.destroy();
assert.equal(nm.handlers.size,0);assert.equal(bt.handlers.size,0);assert.equal(rf.handlers.size,0);assert.equal(settings.handlers.size,0);assert(updates>0);

// Exercise the real contour-to-content callback. Only the frame clock is synthetic.
class Area extends Actor {
    show(){this.visible=true;}
    hide(){this.visible=false;}
    queue_repaint(){}
}
class Clock {
    retarget(){return false;}
    animate(from,to,apply,role,complete){
        if(to===1){
            apply(.88);assert(!center._content.visible);
            apply(.94);assert(center._content.opacity>0&&center._content.opacity<255);
            const opacity=center._content.opacity;
            apply(.92);assert.equal(center._content.opacity,opacity);
        }
        apply(to);complete();
    }
    dispose(){}
}
const Panel=load('attached-panel.js','AttachedPanel',{St:{DrawingArea:Area},ActorMotion:Clock,parseColor,attachmentLayout});
class FakeBackend{state(){return {active:true,interactive:true,subtitle:'On'};}toggle(key){this.toggled=key;}destroy(){this.destroyed=true;}}
const stage=new Actor();stage.get_key_focus=()=>focus;
class FakeShape{constructor(){this.actor=new Actor();this.actor.set=p=>Object.assign(this.actor,p);}setState(state){this.state=state;}}
const Clutter={BinLayout:class{},Orientation:{VERTICAL:1},ActorAlign:{CENTER:1},EventType:{KEY_PRESS:1,BUTTON_PRESS:2,TOUCH_BEGIN:3},KEY_Escape:9,EVENT_STOP:1,EVENT_PROPAGATE:0};
const Center=load('control-center.js','ControlCenter',{Clutter,St:{Button:Actor,Icon:Actor,BoxLayout:Actor,Label:Actor,Widget:Actor},ShapeSurface:FakeShape,Shell:{},Main:{},AttachedPanel:Panel,controlLayout,controlSpec,ControlBackend:FakeBackend,parseColor,global:{stage}});
let opened=0;const root=new Actor();const center=new Center(root,frameGeometry(1920,1080),'#252535',()=>assert.fail('failure'),()=>opened++);
center.open();assert(center._content.visible);assert.equal(center._content.opacity,255);assert.equal(opened,1);assert.equal(stage.handlers.size,1);
center._tiles.get('wifi').button.emit('clicked');assert.equal(center._backend.toggled,'wifi');
const first=center._backend;center.close(true);assert(first.destroyed);assert(!center._content.visible);assert.equal(stage.handlers.size,0);
center.open();assert.notEqual(center._backend,first);center.destroy();assert.equal(root.children.length,0);assert.equal(stage.handlers.size,0);
console.log('ELVORA_CONTROL_CENTER_GATE_OK');
