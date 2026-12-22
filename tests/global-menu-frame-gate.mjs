import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {systemMenuLayout} from '../image/ubuntu/material-expressive/system-menu-layout.mjs';
import {globalMenuLayout,providerEntries,nodeAt,nodeSignature,currentAction} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
for(const [w,h] of [[1920,1080],[1366,768],[1080,1920],[3840,2160],[800,600]]){
    const g=frameGeometry(w,h),l=globalMenuLayout(g);assert(l);
    const system=systemMenuLayout(g);
    assert(l.button.x>=system.button.x+system.button.width+8);
    assert(Math.abs(l.button.x+l.button.width/2-w/2)<=1);
    assert(l.app.x>=l.button.x+l.button.width+12);
    assert(l.app.x+l.app.width<=w-12);
    assert(l.panel.edge==='top');assert(l.content.y>=g.inner.y);
    assert(l.content.x+l.content.width<=g.inner.x+g.inner.width);
    assert(l.content.y+l.content.height<=g.inner.y+g.inner.height);
}
assert.equal(globalMenuLayout(frameGeometry(320,240)),null);
const btn=()=>({_globalMenuButton:true,visible:true,container:{},elvoraMenuSnapshot(){}});
const prefix='orbit-';
const native=btn(),shortcut=btn(),app=btn(),generic=btn(),foreign=btn();
const status={[prefix+'native-1']:native,[prefix+'shortcut-0']:shortcut,[prefix+'fallback-0']:app,[prefix+'fallback-1']:generic,'foreign-native-0':foreign};
assert.deepEqual(providerEntries(status).map(e=>e.button),[shortcut,native]);
native.visible=shortcut.visible=false;
assert.deepEqual(providerEntries(status).map(e=>e.button),[generic]);
native.visible=true;delete native.elvoraMenuSnapshot;
assert.deepEqual(providerEntries(status).map(e=>e.button),[native]); // actual actor needs no snapshot bridge
const tagged=btn();tagged._elvoraOrbitRole='actual-provider-native-2';
assert.deepEqual(providerEntries({'actual-provider-native-2':tagged}).map(e=>e.button),[tagged]);
const win={},other={},source={},otherSource={},act=()=>42;
const leaf={label:'Save',key:'file.save',accel:'Ctrl+S',enabled:true,onActivate:act};
const snapshot={source,items:[{label:'File',children:[leaf,{separator:true},{label:'Disabled',enabled:false,onActivate:act}]}]};
assert.equal(nodeAt(snapshot.items,[0,0]),leaf);
assert.equal(nodeAt(snapshot.items,[0,1]),null);
assert.equal(nodeAt(snapshot.items,[0,2]),null);
assert.equal(nodeAt(snapshot.items,[0,999]),null);
const signature=nodeSignature(leaf);
assert.equal(currentAction(snapshot,source,[0,0],signature,win,win),act);
assert.equal(currentAction(snapshot,source,[0,0],signature,other,win),null);
assert.equal(currentAction(snapshot,otherSource,[0,0],signature,win,win),null);
leaf.enabled=false;assert.equal(currentAction(snapshot,source,[0,0],signature,win,win),null);
leaf.enabled=true;leaf.key='file.close';assert.equal(currentAction(snapshot,source,[0,0],signature,win,win),null);
const shell=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/global-menu.js','utf8');
for(const contract of ['parent.remove_child(actor)','this._row.add_child(actor)','insert_child_at_index','open-state-changed','providerEntries(Main.panel.statusArea)','removeChrome','_stopTimer','this._release()'])assert(shell.includes(contract));
assert(!shell.includes('quickSettings'));
const patch=fs.readFileSync('build/configure-global-menu-frame.py','utf8');
assert(patch.includes('this._native.clear()')&&patch.includes('elvoraMenuSnapshot()')&&patch.includes('request !== String(this._request)'));
// Run the actual host's actor transfer against a lightweight Shell mock.
class Actor{
    constructor(){this.children=[];this.handlers=new Map();this.next=1;}
    get_parent(){return this.parent??null;}
    get_children(){return this.children;}
    get_n_children(){return this.children.length;}
    add_child(a){this.insert_child_at_index(a,this.children.length);}
    insert_child_at_index(a,i){assert(!a.parent);a.parent=this;this.children.splice(i,0,a);}
    remove_child(a){assert.equal(a.parent,this);this.children.splice(this.children.indexOf(a),1);a.parent=null;}
    set_child_at_index(a,i){this.remove_child(a);this.insert_child_at_index(a,i);}
    connect(n,f){const id=this.next++;this.handlers.set(id,[n,f]);return id;}
    disconnect(id){this.handlers.delete(id);}
    emit(n,v){for(const [name,f] of this.handlers.values())if(name===n)f(this,v);}
    add_style_class_name(){} remove_style_class_name(){}
}
const nativeBar=new Actor(),row=new Actor(),container=new Actor(),menu=new Actor();
nativeBar.add_child(container);menu.close=()=>{menu.isOpen=false;};menu.box=new Actor();
const realButton=Object.assign(new Actor(),{_globalMenuButton:true,visible:true,container,menu});
const Panel=vm.runInNewContext(shell.replace(/^import .*;$/gm,'').replace('export class','class')+'\nGlobalMenu',{console});
const host=Object.create(Panel.prototype);let opens=0;
Object.assign(host,{_records:new Map(),_row:row,_active:true,_onOpen:()=>opens++});
host._adopt(realButton);
assert.equal(container.get_parent(),row);assert.equal(nativeBar.get_n_children(),0);
menu.isOpen=true;menu.emit('open-state-changed',true);assert.equal(opens,1);assert(host._open);
host._release();assert.equal(container.get_parent(),nativeBar);assert.equal(menu.handlers.size,0);assert(!menu.isOpen);
console.log('ELVORA_GLOBAL_MENU_FRAME_GATE_OK');
