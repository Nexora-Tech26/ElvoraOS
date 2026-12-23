import assert from 'node:assert/strict';
import {arrange,kinds} from '../image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/widget-grid.mjs';
assert.equal(kinds.length,12);
for(const [cols,rows] of [[4,3],[8,5],[12,7]]){
 const layout=arrange(kinds,{clock:{x:1,y:1,size:'2x2'},date:{x:1,y:1,size:'2x1'}},cols,rows);
 const used=new Set();
 assert.equal(layout.clock.w,2);assert.equal(layout.clock.h,2);
 assert.equal(layout.date.w,2);assert.equal(layout.date.h,1);
 for(const {x,y,w,h} of Object.values(layout)){
  assert(x>=0&&y>=0&&x+w<=cols&&y+h<=rows);
  for(let i=x;i<x+w;i++)for(let j=y;j<y+h;j++){
   const id=i+cols*j;assert(!used.has(id));used.add(id);
  }
 }
 assert.deepEqual(arrange(kinds,layout,cols,rows),layout);
}
console.log('ELVORA_PART118_GRID_OK');
