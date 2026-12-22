import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {tokens, duration, spring, morphRadius, attachmentPath, contrast, shellStyles} from '../image/ubuntu/material-expressive/foundation.mjs';
assert.equal(tokens.version, 1);
assert(Object.isFrozen(tokens.palette.dark));
assert.equal(tokens.regions.taskbar.edge, 'left');
assert.equal(tokens.regions.mediaDisplay.anchor, 'center');
assert.equal(tokens.regions.power.edge, 'right');
assert.equal(tokens.geometry.rightControls.size, 28);
assert.equal(tokens.regions.notch.enabled, false);
assert.equal(tokens.regions.globalMenu.anchor, 'center');
assert.equal(tokens.regions.start.edge, 'bottom');
for (const palette of Object.values(tokens.palette)) {
    for (const [a,b] of [['primary','onPrimary'],['secondary','onSecondary'],['tertiary','onTertiary'],['surface','text'],['surface','muted']])
        assert(contrast(palette[a],palette[b]) >= 4.5, a+' contrast');
}
assert.equal(spring(0),0); assert.equal(spring(1),1);
assert.equal(duration('panel',true),0);
assert.equal(spring(.2,true),1);
assert.equal(morphRadius(20,10,1),10);
for (let i=0;i<=144;i++) {
    const t=i/144; assert(Number.isFinite(spring(t)));
    assert(morphRadius(20,10,t)>=10 && morphRadius(20,10,t)<=20);
}
assert.throws(()=>spring(NaN)); assert.throws(()=>duration('invalid'));
assert.throws(()=>attachmentPath(-1,20));
assert.equal(attachmentPath(0,20),'');
assert.match(attachmentPath(120,240),/^M 0 -18 Q 0 0 18 0/);
assert.match(attachmentPath(120,240),/Q 0 240 0 258 Z$/);
assert(!attachmentPath(1,1).includes('NaN'));
assert(!/color:/.test(shellStyles()),'legacy color owner remains active');
const temp=mkdtempSync(join(tmpdir(),'elvora-expressive-'));
try {
    execFileSync(process.execPath,['build/generate-expressive.mjs',temp]);
    assert.deepEqual(JSON.parse(readFileSync(join(temp,'tokens.json'))),tokens);
    assert.equal(readFileSync(join(temp,'shell.css'),'utf8'),shellStyles());
} finally { rmSync(temp,{recursive:true,force:true}); }
const build=readFileSync('build/ubuntu-live.sh','utf8');
assert(build.includes('node build/generate-expressive.mjs'));
assert(build.includes('/usr/share/elvora/material-expressive'));
assert(build.includes('shell.css'));
console.log('ELVORA_MATERIAL_EXPRESSIVE_FOUNDATION_OK');
