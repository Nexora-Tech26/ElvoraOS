import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {previewGeometry,favoriteStep,windowMenuEntries} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
const m={x:-1920,y:100,width:1920,height:1080};
for(const vertical of [true,false]){
 const g=previewGeometry(m,{x:-1910,y:1110,width:48,height:48},vertical,20);
 assert.equal(g.limit,4);
 assert(g.x>=m.x&&g.x+g.width<=m.x+m.width);
 assert(g.y>=m.y&&g.y+g.height<=m.y+m.height);
}
assert.equal(previewGeometry({x:0,y:0,width:200,height:200},{x:0,y:0,width:40,height:40},true,1),null);
assert.deepEqual(favoriteStep(['a','hidden','b','c'],['a','b','c'],'b',-1),['b','a','hidden','c']);
assert.deepEqual(favoriteStep(['a','hidden','b','c'],['a','b','c'],'b',1),['a','hidden','c','b']);
assert.deepEqual(favoriteStep(['a','b'],['a','b'],'a',-1),['a','b']);
let next=1,focus=null;
const pending=new Map();
class Actor {
 constructor(props={}){Object.assign(this,props);this.handlers=new Map();this.children=[];this.mapped=true;this.hover=false;this.clutter_text={};}
 connect(signal,fn){const id=next++;this.handlers.set(id,{signal,fn});return id;}
 disconnect(id){assert(this.handlers.delete(id));}
 emit(signal,event){for(const {signal:s,fn} of [...this.handlers.values()])if(s===signal)fn(this,event);}
 add_child(actor){this.children.push(actor);}
 set_child(actor){this.add_child(actor);}
 set_position(x,y){this.x=x;this.y=y;}
 set_size(width,height){this.width=width;this.height=height;}
 get_transformed_position(){return [this.x??0,this.y??0];}
 get_transformed_size(){return [this.width??48,this.height??48];}
 contains(a){return a===this||this.children.some(c=>c.contains(a));}
 grab_key_focus(){focus=this;}
 destroy(){this.destroyed=true;}
}
const stage=new Actor();stage.get_key_focus=()=>focus;
const window=new Actor();Object.assign(window,{is_skip_taskbar:()=>false,get_title:()=>'Real window',get_workspace:()=>({index:()=>0}),is_on_all_workspaces:()=>false});
const app=new Actor();app.get_windows=()=>[window];app.get_name=()=>'App';
const owner={_monitor:m,_root:{visible:true},_vertical:true,_layoutHealthy:true,_menus:[],_motionEnabled:()=>false,_windowPreview:()=>new Actor()};
const Main={sessionMode:{},overview:{visible:false},uiGroup:new Actor()};
const GLib={PRIORITY_DEFAULT:0,SOURCE_REMOVE:false,timeout_add:(_p,_ms,fn)=>{const id=next++;pending.set(id,fn);return id;},source_remove:id=>pending.delete(id)};
const St={BoxLayout:Actor,Button:Actor,Label:Actor};
const Clutter={Orientation:{VERTICAL:1},ActorAlign:{CENTER:1},EventType:{KEY_PRESS:1,BUTTON_PRESS:2},KEY_Escape:9,EVENT_STOP:1,EVENT_PROPAGATE:0};
const source=fs.readFileSync('image/ubuntu/extensions/elvora-launcher@nexora-tech26/window-previews.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Previews=vm.runInNewContext(source+'\nWindowPreviews',{St,Clutter,GLib,Pango:{EllipsizeMode:{END:1}},Main,previewGeometry,windowMenuEntries,framePanelOpen:()=>false,closeFramePanels:()=>{},console,global:{stage,display:{get_monitor_in_fullscreen:()=>false},workspace_manager:{get_active_workspace_index:()=>0}}});
const p=new Previews(owner),button=new Actor({x:-1900,y:400,width:48,height:48});
button.hover=true;p.hover(button,app);assert.equal(pending.size,1);
let [id,fn]=[...pending][0];pending.delete(id);fn();
assert(p.actor);assert.equal(focus,null,'hover is non-modal');assert.equal(stage.handlers.size,1);
const old=p.actor;p.close();assert(old.destroyed);assert.equal(stage.handlers.size,0);assert.equal(window.handlers.size,0);
assert(p.open(button,app,true));assert.equal(focus,p._rows[0]);p.close(true);assert.equal(focus,button);
button.hover=true;p.hover(button,app);p.close();assert.equal(pending.size,0,'cancel stale hover');
owner._dragging=true;assert.equal(p.open(button,app,true),false);
owner._dragging=false;Main.sessionMode.isLocked=true;assert.equal(p.open(button,app,false),false);
console.log('ELVORA_ADVANCED_TASKBAR_GATE_OK');
