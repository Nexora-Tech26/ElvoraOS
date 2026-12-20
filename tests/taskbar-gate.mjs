import assert from 'node:assert/strict';
import fs from 'node:fs';
const path = 'image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
const {geometry, selectApps} = await import('data:text/javascript;base64,' +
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
console.log('ELVORA_TASKBAR_GATE_OK');
