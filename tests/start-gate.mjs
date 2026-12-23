import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {startLayout,startButtonPosition,rankItems,SETTINGS_PANELS} from '../image/ubuntu/material-expressive/start-layout.mjs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
for(const [w,h] of [[1920,1080],[1366,768],[1080,1920],[3840,2160]]){
 const f=frameGeometry(w,h),l=startLayout(f);assert(l);
 assert.equal(l.button.x+l.button.width/2,w/2);assert(l.button.y+l.button.height<=h);assert.equal(startButtonPosition(l,0).y,l.button.y);assert(startButtonPosition(l,1).y<l.button.y);
 assert.equal(l.panel.origin.y,f.inner.y+f.inner.height);
 assert(l.content.x>=0&&l.content.y>=0);
 for(const p of [.05,.4,1])assert(traceAttachment(new Proxy({}, {get:()=> (...v)=>assert(v.every(Number.isFinite))}),l.panel,p));
}
assert.equal(startLayout(frameGeometry(320,240)),null);
const list=[{name:'Wi-Fi',keywords:'network wireless'},{name:'Network',keywords:'Wi-Fi internet'},{name:'Żółć'}];
assert.equal(rankItems(list,'wi-fi')[0].name,'Wi-Fi');
assert.equal(rankItems(list,'wireless network')[0].name,'Wi-Fi');
assert.equal(rankItems(list,'zolc')[0].name,'Żółć');
let activated,queries=0,disabled=false,fail=false;
const app=id=>({activate:()=>activated=id,create_icon_texture:()=>({})});
const info=(id,name,show=true)=>({get_id:()=>id,get_name:()=>name,should_show:()=>show,get_description:()=>name,get_keywords:()=>[]});
const installed=[info('org.calculator.desktop','Calculator'),info('secret.desktop','Hidden',false)];
const apps={get_installed:()=>installed,lookup_app:id=>id==='org.calculator.desktop'||id==='gnome-wifi-panel.desktop'?app(id):null};
const variant=v=>({deepUnpack:()=>v});
const provider={appInfo:{get_id:()=> 'org.gnome.Nautilus.desktop'},proxy:{
 async GetInitialResultSetAsync(terms,cancel){queries++;assert.deepEqual([...terms],['report']);if(fail)throw new Error('injected provider failure');return [['file:///home/test/report.pdf','special:foo','smb://remote/report.pdf']];},
 async GetResultMetasAsync(ids){assert.equal(ids.length,1);return [[{id:variant(ids[0]),name:variant('report.pdf'),description:variant('Documents')},{id:variant('unexpected'),name:variant('unexpected')}]];}},
 activateResult:id=>activated=id};
const other={appInfo:{get_id:()=> 'other.desktop'},proxy:{GetInitialResultSetAsync(){assert.fail('Other provider queried');}}};
const Gio={File:{new_for_uri:uri=>({is_native:()=>uri.startsWith('file:///')})},Settings:{new:()=>({get_boolean:()=>disabled,get_strv:()=>[]})}};
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/start-backend.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Backend=vm.runInNewContext(source+'\nStartBackend',{Gio,GioUnix:{DesktopAppInfo:{new:()=>null}},Shell:{AppSystem:{get_default:()=>apps}},RemoteSearch:{loadRemoteSearchProviders:()=>[other,provider]},rankItems,SETTINGS_PANELS,console});
const backend=new Backend();
assert.equal(backend.applications('').length,1);backend.applications('calc')[0].activate();assert.equal(activated,'org.calculator.desktop');
backend.settings('wireless')[0].activate();assert.equal(activated,'gnome-wifi-panel.desktop');
const cancel={is_cancelled:()=>false};let result=await backend.files('report',cancel);
assert.equal(result.items.length,1);result.items[0].activate();assert.equal(activated,'file:///home/test/report.pdf');
disabled=true;result=await backend.files('report',cancel);assert(result.status);assert.equal(queries,1);disabled=false;
fail=true;result=await backend.files('report',cancel);assert(result.status);assert.equal(queries,2);fail=false;
result=await backend.files('report',{is_cancelled:()=>true});assert.equal(result.items.length,0);assert.equal(queries,2);
const superSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/super-lease.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const display={handlers:new Map([[1,()=>{}]]),blocked:new Set(),connect(_s,f){this.handlers.set(2,f);return 2;},disconnect(id){this.handlers.delete(id);}};
const GObject={signal_handler_find:()=>1,signal_handler_block:(o,id)=>o.blocked.add(id),signal_handler_unblock:(o,id)=>o.blocked.delete(id),signal_handler_is_connected:(o,id)=>o.handlers.has(id)};
const Lease=vm.runInNewContext(superSource+'\nSuperLease',{GObject,console});let taps=0;const lease=new Lease(display,()=>taps++);
assert(lease.acquire());assert(lease.acquire());assert(display.blocked.has(1));display.handlers.get(2)();assert.equal(taps,1);
lease.release();lease.release();assert(!display.blocked.size);assert(!display.handlers.has(2));assert(display.handlers.has(1));
// Verify a provider reply that arrives after the user changes the query
// cannot mutate the current Start results.
const panelSource=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/start-panel.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
class Cancellable {cancel(){this.cancelled=true;}is_cancelled(){return Boolean(this.cancelled);}}
const Panel=vm.runInNewContext(panelSource+'\nStartPanel',{Gio:{Cancellable},console});
const panel=Object.create(Panel.prototype);panel._open=true;panel._generation=1;
let resolveOld;const groups=[];
panel._backend={applications:()=>[],settings:()=>[],files:()=>new Promise(r=>resolveOld=r)};
panel._list={destroy_all_children(){}};
panel._group=(title,items)=>{if(items.length)groups.push(title);};
panel._label=()=>({destroy(){}});
const old=panel._search('old',1);
panel._cancelSearch();resolveOld({items:[{name:'stale'}],status:''});await old;
assert.equal(groups.length,0);assert.equal(panel._cancel,null);
console.log('ELVORA_START_GATE_OK');

const tabs=Object.create(Panel.prototype);
tabs._open=true;tabs._generation=1;
tabs._list={destroy_all_children(){}};
tabs._label=()=>{};
tabs._backend={applications:()=>[1],favorites:()=>[2],folders:()=>[3],settings:()=>[4]};
for(const [i,title] of ['Apps','Favorites','Folders','Settings'].entries()){
 tabs._tab=title;let result;
 tabs._group=(name,items)=>{result=[name,...items];};
 await tabs._search('',1);
 assert.deepEqual(result,[title,i+1]);
}
