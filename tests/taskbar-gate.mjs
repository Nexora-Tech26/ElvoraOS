import assert from 'node:assert/strict';
import fs from 'node:fs';
const path = 'image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
const {geometry, selectApps, intersects, visibility, folderEntries} = await import('data:text/javascript;base64,' +
    Buffer.from(fs.readFileSync(path)).toString('base64'));
assert.deepEqual(selectApps(['files','web'], ['web','editor','files'], 'editor', 4),
    {ids:['files','web','editor'], overflow:false});
assert.deepEqual(selectApps(['files','web','editor'], ['z','y'], 'z', 3),
    {ids:['files','z'], overflow:true});
assert.deepEqual(selectApps([], ['c','a','b'], null, 2), {ids:['a'],overflow:true});
assert.deepEqual(selectApps([], ['a','b'], 'b', 1), {ids:[],overflow:true});
assert.deepEqual(selectApps([], [], null, 3), {ids:[],overflow:false});
for (const width of [320,360,480,560,768,1024,1920,3840]) {
    const g = geometry(width);
    const total = (g.capacity + 4)*g.button + 3*(g.inset*2+2) + (g.capacity+3)*g.gap;
    assert(total <= width - 16, 'islands fit ' + width);
    assert(g.capacity >= 1);
}
const dock = {x:100,y:700,width:500,height:60};
assert(intersects(dock,{x:0,y:0,width:900,height:760}));
assert(!intersects(dock,{x:0,y:0,width:900,height:700}));
assert(!intersects(dock,{x:600,y:700,width:500,height:60}));
const state = {blocked:false,autoHide:true,overlap:true,edge:false,menuOpen:false,held:false,keyboardFocus:false};
assert.equal(visibility(state),false);
for (const update of [{edge:true},{menuOpen:true},{held:true},{keyboardFocus:true},{overlap:false},{autoHide:false}])
    assert.equal(visibility({...state,...update}),true);
assert.equal(visibility({...state,blocked:true,edge:true,menuOpen:true}),false);
const items = Array.from({length:10},(_,i)=>({name:String(i),display:String(i),modified:i,hidden:i===9}));
assert.deepEqual(folderEntries(items).map(x=>x.name), ['8','7','6','5','4','3']);
console.log('ELVORA_TASKBAR_GATE_OK');
