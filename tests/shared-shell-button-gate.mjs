import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {componentContract,selectState,componentColors} from '../image/ubuntu/material-expressive/components.mjs';
class Actor{
 constructor(options={}){Object.assign(this,options);this.handlers=new Map();this.next=1;this.children=[];}
 connect(name,fn){const id=this.next++;this.handlers.set(id,{name,fn});return id;}
 disconnect(id){assert(this.handlers.delete(id));}
 emit(name){for(const {name:n,fn} of [...this.handlers.values()])if(n===name)fn(this);}
 set(o){Object.assign(this,o);}
 set_size(w,h){this.width=w;this.height=h;}
 add_child(a){this.children.push(a);}
 set_child(a){this.child=a;}
 set_style(s){this.style=s;}
 destroy(){this.emit('destroy');}
}
class ShapeSurface{
 constructor(){this.actor=new Actor();}
 setState(state){this.state=state;}
 setColor(color){this.color=color;}
 destroy(){this.destroyed=true;}
}
const St={Button:Actor,Widget:Actor,Label:Actor};
const Clutter={BinLayout:class{},ActorAlign:{CENTER:1}};
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/expressive-button.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Klass=vm.runInNewContext(source+'\nExpressiveButton',{St,Clutter,ShapeSurface,componentContract,selectState,componentColors});
const palette=componentContract().tokens.palette.dark;
let clicks=0;
const control=new Klass({label:'Action',component:'widget',palette,toggle:true,onActivate:()=>clicks++});
const actor=control.actor, surface=control._surface;
assert.equal(actor.accessible_name,'Action');assert(actor.can_focus);assert(actor.width>=48);
assert.equal(surface.state,'rest');assert.equal(surface.color,palette.tertiary);
actor.hover=true;actor.emit('notify::hover');assert.equal(surface.state,'hover');
actor.pressed=true;actor.emit('notify::pressed');assert.equal(surface.state,'pressed');
actor.pressed=false;actor.checked=true;actor.emit('notify::checked');assert.equal(surface.state,'selected');
actor.emit('clicked');assert.equal(clicks,1);
control.setEnabled(false);assert(!actor.can_focus);assert.equal(surface.state,'disabled');
actor.emit('clicked');assert.equal(clicks,1);
control.setPalette(componentContract().tokens.palette.light);assert.equal(surface.color,componentContract().tokens.palette.light.surface);
control.destroy();assert.equal(actor.handlers.size,0);assert(surface.destroyed);
console.log('ELVORA_SHARED_SHELL_BUTTON_GATE_OK');
