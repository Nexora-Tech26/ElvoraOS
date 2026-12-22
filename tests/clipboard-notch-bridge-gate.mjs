import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
// Execute the installed provider's exact bridge with mock linked lists.
const source=fs.readFileSync(process.argv[2],'utf8');
function method(name){
    const start=source.indexOf('  '+name+'(');assert(start>=0,name);
    const end=source.indexOf('\n  }',start);assert(end>start,name);
    return source.slice(start,end+4);
}
const context={PRIVATE_MODE:false,DS:{TYPE_TEXT:1}};
const bridge=vm.runInNewContext('({'+method('elvoraNotchSnapshot')+','+method('elvoraNotchSelect')+'})',context);
let privateMode=false,selected=[];
const favorite={id:2,type:1,text:'Pinned',favorite:true};
const current={id:1,type:1,text:'New\ntext',favorite:false};
bridge.settings={get_boolean:k=>{assert.equal(k,'private-mode');return privateMode;}};
bridge.entries={last:()=>current};bridge.favoriteEntries={last:()=>favorite};
bridge._selectEntry=(...args)=>selected.push(args);
let snap=bridge.elvoraNotchSnapshot();assert.equal(snap.entries.length,2);
assert.equal(snap.entries[0].preview,'Pinned');assert.equal(snap.entries[1].preview,'New text');
assert.equal(bridge.elvoraNotchSelect(snap.entries[1].token),true);
assert.equal(selected[0][0],current);assert.equal(selected[0][1],true);assert.equal(selected[0][2],false);
assert.equal(bridge.elvoraNotchSelect({id:1}),false);
privateMode=true;assert.equal(bridge.elvoraNotchSnapshot().entries.length,0);assert.equal(bridge.elvoraNotchSelect(current),false);
privateMode=false;context.PRIVATE_MODE=true;assert.equal(bridge.elvoraNotchSnapshot().entries.length,0);assert.equal(bridge.elvoraNotchSelect(current),false);
context.PRIVATE_MODE=false;bridge.entries={last:()=>null};assert.equal(bridge.elvoraNotchSelect(current),false);
bridge.settings=null;assert.equal(bridge.elvoraNotchSnapshot().ready,false);
assert.equal(selected.length,1);
console.log('ELVORA_CLIPBOARD_NOTCH_BRIDGE_GATE_OK');
