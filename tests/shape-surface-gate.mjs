import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {weightedContour,drawContour,stateShape,POINTS} from '../image/ubuntu/material-expressive/shapes.mjs';
import {parseColor} from '../image/ubuntu/material-expressive/motion.mjs';
let next=1,paints=0,disposed=0,curves=0,redraws=0,pending=null;
class DrawingArea{
    constructor(options){assert.equal(options.reactive,false);assert.equal(options.can_focus,false);this.handlers=new Map();this.size=[80,64];}
    connect(name,fn){const id=next++;this.handlers.set(id,{name,fn});return id;}
    disconnect(id){assert(this.handlers.delete(id));}
    emit(name){for(const {name:n,fn} of [...this.handlers.values()])if(n===name)fn(this);}
    get_surface_size(){return this.size;}
    get_context(){return {newPath(){},moveTo(){},curveTo(...p){assert(p.every(Number.isFinite));curves++;},closePath(){},
        setSourceRGBA(...v){assert(v.every(x=>Number.isFinite(x)&&x>=0&&x<=1));},fill(){paints++;},$dispose(){disposed++;}};}
    queue_repaint(){redraws++;}
    destroy(){this.emit('destroy');}
}
class ActorMotion{
    animate(from,to,apply,role){assert.equal(role,'shape');pending=apply;}
    dispose(){pending=null;}
}
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/shape-surface.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Klass=vm.runInNewContext(source+'\nShapeSurface',{St:{DrawingArea},ActorMotion,weightedContour,drawContour,stateShape,parseColor});
const surface=new Klass();const actor=surface.actor;
actor.emit('repaint');assert.equal(paints,1);assert.equal(disposed,1);assert.equal(curves,POINTS);
surface.setState('selected');pending(.4);assert(redraws>0);
const before=JSON.stringify(surface._weights);
surface.setState('pressed');pending(0);assert.equal(JSON.stringify(surface._weights),before);
actor.size=[120,36];actor.emit('repaint');assert.equal(paints,2);assert.equal(curves,2*POINTS);
pending(1);actor.emit('repaint');assert.equal(disposed,3);
surface.setColor('#334455');assert.throws(()=>surface.setColor('bad'));
surface.destroy();assert.equal(actor.handlers.size,0);assert.equal(pending,null);
console.log('ELVORA_SHAPE_SURFACE_GATE_OK');
