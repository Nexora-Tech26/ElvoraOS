import assert from 'node:assert/strict';
import {shapes,POINTS,contour,weightedContour,contourPath,interpolateContours,drawContour,attachedPanel,stateShape,ShapeState,shapeStyles} from '../image/ubuntu/material-expressive/shapes.mjs';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
const same=(a,b)=>a.forEach((point,i)=>point.forEach((v,j)=>close(v,b[i][j])));
function check(points,w,h){
    assert.equal(points.length,POINTS);
    for(let i=0;i<points.length;i++){
        const [x,y]=points[i], [nx,ny]=points[(i+1)%points.length];
        assert(Number.isFinite(x)&&Number.isFinite(y));
        assert(x>=-1e-7&&x<=w+1e-7&&y>=-1e-7&&y<=h+1e-7);
        // Positive angular winding implies no crossing of radial vertices.
        assert((x-w/2)*(ny-h/2)-(y-h/2)*(nx-w/2)>0);
    }
    const p=contourPath(points);
    assert(p.startsWith('M ')&&p.endsWith(' Z'));
    assert.equal((p.match(/ Q /g)||[]).length,POINTS);
}
for(const name of Object.keys(shapes)){
    for(const [w,h] of [[112,84],[32,32],[240,36],[16,80],[1,1],[3840,2160]])check(contour(name,w,h),w,h);
}
for(const a of Object.keys(shapes))for(const b of Object.keys(shapes)){
    const from=contour(a,120,56),to=contour(b,120,56);
    same(interpolateContours(from,to,0),from);same(interpolateContours(from,to,1),to);
    for(const t of [.2,.5,.8])check(interpolateContours(from,to,t),120,56);
}
assert.notDeepEqual(contour('asymmetric',100,60),contour('offset',100,60));
assert.notDeepEqual(contour('rosette',100,100),contour('ellipse',100,100));
assert.throws(()=>contour('missing',100,100));assert.throws(()=>contour('constructor',100,100));assert.throws(()=>contour('capsule',-1,12));
assert.throws(()=>weightedContour({capsule:-1},100,60));
assert.equal(stateShape('textButton','pressed'),'softRect');
assert.throws(()=>stateShape('widget','missing'));
const state=new ShapeState('iconButton');state.setState('selected',0);
const before=state.sample(64,64,100);state.setState('pressed',100);same(before,state.sample(64,64,100));
check(state.sample(128,80,150),128,80);
same(state.sample(64,64,400),contour('softDiamond',64,64));
state.setState('hover',420);state.setReduced(true,430);
same(state.sample(64,64,430),contour('blossom',64,64));
const calls=[];const cairo={newPath:()=>calls.push('new'),moveTo:()=>calls.push('move'),curveTo:(...a)=>{assert(a.every(Number.isFinite));calls.push('curve');},closePath:()=>calls.push('close')};
drawContour(cairo,contour('petal',112,84));assert.equal(calls.filter(v=>v==='curve').length,POINTS);assert.equal(calls.at(-1),'close');
assert.match(attachedPanel(120,240),/^M 0 -18 Q 0 0 18 0/);
assert.match(attachedPanel(120,240),/Q 0 240 0 258 Z$/);
assert.equal(attachedPanel(0,20),'');
assert.match(shapeStyles(),/\.elvora-expressive-button:hover/);
const dir=mkdtempSync(join(tmpdir(),'elvora-shapes-'));
try{
    execFileSync(process.execPath,['build/generate-shapes.mjs',dir]);
    const data=JSON.parse(readFileSync(join(dir,'shapes.json')));
    assert.equal(Object.keys(data.examples).length,Object.keys(shapes).length);
    const svg=readFileSync(join(dir,'shape-preview.svg'),'utf8');
    assert.match(svg,/^<svg/);assert.equal((svg.match(/<path /g)||[]).length,12);
    assert.match(svg,/attached panel/);
    assert.equal(readFileSync(join(dir,'shapes.css'),'utf8'),shapeStyles());
}finally{rmSync(dir,{recursive:true,force:true});}
console.log('ELVORA_EXPRESSIVE_SHAPE_GATE_OK');
