// Part 94 — one screen-space contract for all attached panel edges.
import {tokens} from './foundation.mjs';
const K=.5522847498307936;
const EDGES=['left','top','right','bottom'];
const ANCHORS=['start','center','end'];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function attachmentLayout(frame,{edge,anchor='center',length=260,depth=200,corner=null,offset=null}={}) {
    if(!frame||!EDGES.includes(edge)||!ANCHORS.includes(anchor)||
        !Number.isFinite(length)||!Number.isFinite(depth)||length<=0||depth<=0)
        return null;
    const i=frame.inner, vertical=edge==='left'||edge==='right';
    const span=vertical?i.height:i.width, cross=vertical?i.width:i.height;
    const join=Math.min(tokens.geometry.panel.join, Math.floor((span-2*frame.radius)/8));
    const cornerJoin=corner==='bottom-left'&&edge==='left'&&anchor==='end';
    const maxLength=span-(cornerJoin?1:2)*(frame.radius+join+2);
    const l=Math.min(Math.round(length),maxLength), d=Math.min(Math.round(depth),Math.floor(cross*.68));
    if(join<2||l<24||d<16)return null;
    const min=frame.radius+join+2, max=span-min-l;
    const start=cornerJoin?span-l:Number.isFinite(offset)?clamp(Math.round(offset),min,max):anchor==='start'?min:anchor==='end'?max:Math.round((min+max)/2);
    const x=edge==='right'?i.x+i.width:i.x;
    const y=edge==='bottom'?i.y+i.height:i.y;
    const origin=vertical?{x,y:y+start}:{x:x+start,y};
    // A small 2px overlap into the opaque frame avoids hairline seams.
    const overlap=2;
    const bounds=cornerJoin?{x:x-overlap,y:origin.y-join,width:d+join+overlap,height:l+join+overlap}:vertical
        ? {x:edge==='left'?x-overlap:x-d,y:origin.y-join,width:d+overlap,height:l+2*join}
        : {x:origin.x-join,y:edge==='top'?y-overlap:y-d,width:l+2*join,height:d+overlap};
    return Object.freeze({edge,anchor,...(cornerJoin?{corner}:{}),length:l,depth:d,join,overlap,origin:Object.freeze(origin),
        bounds:Object.freeze(bounds)});
}

// Local u follows the boundary, v grows into the desktop. Transform every
// endpoint and Bezier control point, so all four edges have identical joins.
export function attachmentPoint(layout,u,v) {
    const {edge,origin:o}=layout;
    switch(edge){
    case 'left':return [o.x+v,o.y+u];
    case 'right':return [o.x-v,o.y+u];
    case 'top':return [o.x+u,o.y+v];
    case 'bottom':return [o.x+u,o.y-v];
    default:throw new RangeError('Invalid edge');
    }
}
export function traceAttachment(cr,layout,progress=1) {
    if(!layout||!Number.isFinite(progress)||progress<=0)return false;
    const p=clamp(progress,0,1);
    // Both width and depth morph; centered at the fixed attachment point.
    const l=layout.length*(.64+.36*p), d=layout.depth*p;
    if(layout.corner==='bottom-left'){
        const {x}=layout.origin,b=layout.origin.y+layout.length,t=b-l,v=x+d;
        const r=Math.min(tokens.geometry.panel.radius,d*.46,l*.24),j=Math.min(layout.join,d-r,l*.18),o=layout.overlap;
        cr.moveTo(x-o,t-j);cr.lineTo(x,t-j);
        cr.curveTo(x,t-j+j*K,x+j-j*K,t,x+j,t);
        cr.lineTo(v-r,t);cr.curveTo(v-r+r*K,t,v,t+r-r*K,v,t+r);
        cr.lineTo(v,b-j);cr.curveTo(v,b-j+j*K,v+j-j*K,b,v+j,b);
        cr.lineTo(v+j,b+o);cr.lineTo(x-o,b+o);cr.closePath();return true;
    }
    const shift=(layout.length-l)/2;
    const r=Math.min(tokens.geometry.panel.radius,d*.46,l*.24);
    const j=Math.min(layout.join,d-r,l*.18);
    const map=(u,v)=>attachmentPoint(layout,u+shift,v);
    const move=(u,v)=>cr.moveTo(...map(u,v));
    const line=(u,v)=>cr.lineTo(...map(u,v));
    const curve=(a,b,c,e,f,g)=>cr.curveTo(...map(a,b),...map(c,e),...map(f,g));
    // Concave joining curves are tangent to the frame and panel side.
    move(-j,-layout.overlap);
    line(-j,0);
    curve(-j+j*K,0,0,j-j*K,0,j);
    line(0,d-r);
    curve(0,d-r+r*K,r-r*K,d,r,d);
    line(l-r,d);
    curve(l-r+r*K,d,l,d-r+r*K,l,d-r);
    line(l,j);
    curve(l,j-j*K,l+j-j*K,0,l+j,0);
    line(l+j,-layout.overlap);
    cr.closePath();
    return true;
}
