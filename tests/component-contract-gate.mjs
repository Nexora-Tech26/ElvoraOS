import assert from 'node:assert/strict';
import {componentContract,selectState,componentColors} from '../image/ubuntu/material-expressive/components.mjs';
import {contrast} from '../image/ubuntu/material-expressive/foundation.mjs';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const contract=componentContract();
assert.equal(contract.version,1);
assert.equal(selectState({disabled:true,pressed:true,selected:true,hover:true}),'disabled');
assert.equal(selectState({pressed:true,selected:true}),'pressed');
assert.equal(selectState({selected:true,hover:true}),'selected');
assert.equal(selectState({hover:true}),'hover');
assert.equal(selectState(),'rest');
for(const [name,descriptor] of Object.entries(contract.components)){
    assert(descriptor.minimum.every(n=>n>=48));
    for(const state of Object.keys(contract.stateShapes[name])){
        for(const p of Object.values(contract.tokens.palette)){
            const {background,foreground}=componentColors(p,name,state);
            assert(contrast(background,foreground)>=4.5);
        }
    }
}
assert.throws(()=>componentColors({},'widget','rest'));
const dir=fs.mkdtempSync(join(tmpdir(),'elvora-components-'));
try{
    execFileSync(process.execPath,['build/generate-components.mjs',dir]);
    assert.deepEqual(JSON.parse(fs.readFileSync(join(dir,'components.json'))),contract);
    assert.equal(JSON.parse(fs.readFileSync(join(dir,'component-parity.json'))).shapes.length,33);
}finally{fs.rmSync(dir,{recursive:true,force:true});}
console.log('ELVORA_COMPONENT_CONTRACT_GATE_OK');
