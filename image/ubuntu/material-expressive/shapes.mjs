// Part 91 — original Elvora shape library. No desktop or toolkit dependency.
import {tokens,attachmentPath} from './foundation.mjs';
import {MotionTrack} from './motion.mjs';

export const POINTS=96;
const TAU=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,label)=>{if(!Number.isFinite(v))throw new TypeError(label+' must be finite');return v;};
// Radii are relative to half the smaller dimension, clockwise from top-left.
export const shapes=Object.freeze({
    capsule:Object.freeze({kind:'rect',r:Object.freeze([1,1,1,1])}),
    softRect:Object.freeze({kind:'rect',r:Object.freeze([.42,.42,.42,.42])}),
    asymmetric:Object.freeze({kind:'rect',r:Object.freeze([.22,.95,.30,.82])}),
    offset:Object.freeze({kind:'rect',r:Object.freeze([.94,.26,.88,.25])}),
    squircle:Object.freeze({kind:'superellipse',power:4}),
    softDiamond:Object.freeze({kind:'superellipse',power:1.55}),
    ellipse:Object.freeze({kind:'superellipse',power:2}),
    rosette:Object.freeze({kind:'radial',lobes:8,base:.84,amplitude:.12,phase:0}),
    petal:Object.freeze({kind:'radial',lobes:5,base:.83,amplitude:.14,phase:.35}),
    blossom:Object.freeze({kind:'radial',lobes:4,base:.85,amplitude:.13,phase:Math.PI/4}),
    wave:Object.freeze({kind:'radial',lobes:3,base:.84,amplitude:.13,phase:.55}),
});
export const stateShapes=Object.freeze({
    textButton:Object.freeze({rest:'capsule',hover:'asymmetric',pressed:'softRect',selected:'offset',disabled:'softRect'}),
    iconButton:Object.freeze({rest:'squircle',hover:'blossom',pressed:'softDiamond',selected:'rosette',disabled:'squircle'}),
    widget:Object.freeze({rest:'softRect',hover:'asymmetric',pressed:'offset',selected:'squircle',disabled:'softRect'}),
});

function dimensions(width,height){
    finite(width,'width');finite(height,'height');
    if(width<=0||height<=0||width>16384||height>16384)throw new RangeError('Unsupported shape dimensions');
    return [width/2,height/2];
}
function roundedInside(x,y,hw,hh,radii){
    const quadrant=y<0?(x<0?0:1):(x<0?3:2);
    const r=radii[quadrant]*Math.min(hw,hh);
    const ax=Math.abs(x),ay=Math.abs(y);
    if(ax>hw||ay>hh)return false;
    if(r===0||ax<=hw-r||ay<=hh-r)return true;
    return (ax-hw+r)**2+(ay-hh+r)**2<=r*r;
}
function radius(shape,ux,uy,hw,hh,angle){
    if(shape.kind==='superellipse')
        return (Math.abs(ux)**shape.power+Math.abs(uy)**shape.power)**(-1/shape.power);
    if(shape.kind==='radial')return shape.base+shape.amplitude*Math.cos(shape.lobes*angle+shape.phase);
    // Find the intersection of this ray with the exact asymmetric rounded box.
    let lo=0,hi=Math.min(Math.abs(ux)>1e-10?1/Math.abs(ux):Infinity,Math.abs(uy)>1e-10?1/Math.abs(uy):Infinity);
    for(let i=0;i<24;i++){
        const mid=(lo+hi)/2;
        if(roundedInside(mid*ux*hw,mid*uy*hh,hw,hh,shape.r))lo=mid;else hi=mid;
    }
    return lo;
}
// All silhouettes share the same ordered rays in normalized coordinates.
// Nonnegative convex weights keep each outline star-shaped during a morph.
export function contour(name,width,height){
    if(!Object.hasOwn(shapes,name))throw new RangeError('Unknown shape: '+name);
    const shape=shapes[name];
    const [hw,hh]=dimensions(width,height);
    return Array.from({length:POINTS},(_,i)=>{
        const angle=i*TAU/POINTS-Math.PI/2,ux=Math.cos(angle),uy=Math.sin(angle);
        const r=radius(shape,ux,uy,hw,hh,angle);
        return [hw+hw*r*ux,hh+hh*r*uy];
    });
}
export function weightedContour(weights,width,height){
    if(!weights||typeof weights!=='object')throw new TypeError('Shape weights required');
    const entries=Object.entries(weights);
    let sum=0;
    for(const [name,w] of entries){
        if(!Object.hasOwn(shapes,name)||finite(w,'weight')<0)throw new RangeError('Invalid shape weight');
        sum+=w;
    }
    if(!Number.isFinite(sum)||sum<=0)throw new RangeError('Empty shape weights');
    const points=Array.from({length:POINTS},()=>[0,0]);
    for(const [name,w] of entries){
        if(!w)continue;
        const sample=contour(name,width,height);
        for(let i=0;i<POINTS;i++){points[i][0]+=sample[i][0]*w/sum;points[i][1]+=sample[i][1]*w/sum;}
    }
    return points;
}
export function interpolateContours(from,to,progress){
    if(from.length!==POINTS||to.length!==POINTS)throw new RangeError('Canonical contour length required');
    const t=clamp(finite(progress,'progress'),0,1);
    return from.map((p,i)=>{
        if(p.length!==2||to[i].length!==2)throw new TypeError('Expected point');
        return p.map((v,j)=>finite(v,'point')+(finite(to[i][j],'point')-v)*t);
    });
}
const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const pointString=p=>p.map(v=>Number(finite(v,'coordinate').toFixed(3))).join(' ');
// Smooth quadratic segments using midpoint joins; no path-topology changes.
export function contourPath(points){
    if(points.length!==POINTS)throw new RangeError('Canonical contour length required');
    let result='M '+pointString(midpoint(points.at(-1),points[0]));
    for(let i=0;i<points.length;i++)
        result+=' Q '+pointString(points[i])+' '+pointString(midpoint(points[i],points[(i+1)%points.length]));
    return result+' Z';
}
// Same exact contour in Cairo's cubic path APIs for the forthcoming Shell renderer.
export function drawContour(context,points){
    if(points.length!==POINTS)throw new RangeError('Canonical contour length required');
    context.newPath();
    let start=midpoint(points.at(-1),points[0]);
    context.moveTo(...start);
    for(let i=0;i<points.length;i++){
        const p=points[i],end=midpoint(p,points[(i+1)%points.length]);
        context.curveTo(start[0]+(p[0]-start[0])*2/3,start[1]+(p[1]-start[1])*2/3,
                        end[0]+(p[0]-end[0])*2/3,end[1]+(p[1]-end[1])*2/3,...end);
        start=end;
    }
    context.closePath();
}
export function attachedPanel(depth,length,corner=tokens.geometry.panel.radius,join=tokens.geometry.panel.join){
    return attachmentPath(depth,length,corner,join);
}
export function stateShape(component,state){
    const mapping=Object.hasOwn(stateShapes,component)?stateShapes[component]:null;
    if(!mapping||!Object.hasOwn(mapping,state))throw new RangeError('Unknown component/state');
    return mapping[state];
}
// Resizing and retargeting operate on shape weights, not a stale pixel path.
// A new state starts at the currently displayed contour, with no shape jump.
export class ShapeState {
    constructor(component='textButton',state='rest',reduced=false){
        this.component=component;this.state=state;
        const name=stateShape(component,state);
        this.from={[name]:1};this.to=name;
        this.track=new MotionTrack(1,{role:'shape',bounded:true,reduced});
    }
    weights(now){
        const t=this.track.sample(now).value;
        const w={};
        for(const [name,value] of Object.entries(this.from))if(value*(1-t)>1e-12)w[name]=value*(1-t);
        w[this.to]=(w[this.to]??0)+t;
        return w;
    }
    setState(state,now){
        const next=stateShape(this.component,state);
        if(next===this.to)return;
        this.from=this.weights(now);this.to=next;this.state=state;
        this.track=new MotionTrack(0,{role:'shape',bounded:true,reduced:this.track.reduced});
        this.track.retarget(1,now);
    }
    setReduced(reduced,now){this.track.setReduced(reduced,now);}
    sample(width,height,now){return weightedContour(this.weights(now),width,height);}
}
export function shapeStyles(){
    const cssRadius=name=>shapes[name].r.map(v=>Math.round(v*tokens.geometry.button.resting)+'px').join(' ');
    // Only owned classes; these are a rounded-rectangle fallback for tools
    // unable to render organic vector contours. Native GNOME buttons stay intact.
    return `/* Elvora Part 91: CSS fallback for owned expressive controls. */
.elvora-expressive-button { border-radius: ${cssRadius('capsule')}; }
.elvora-expressive-button:hover { border-radius: ${cssRadius('asymmetric')}; }
.elvora-expressive-button:active { border-radius: ${cssRadius('softRect')}; }
.elvora-expressive-button:checked { border-radius: ${cssRadius('offset')}; }
.elvora-expressive-button:insensitive { border-radius: ${cssRadius('softRect')}; }
`;
}
