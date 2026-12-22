// Part 94 — one screen-space contract for all attached panel edges.
import {tokens} from './foundation.mjs';
const K=.5522847498307936;
const EDGES=['left','top','right','bottom'];
const ANCHORS=['start','center','end'];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function attachmentLayout(frame,{edge,anchor='center',length=260,depth=200,corner=null,offset=null,restLength=0,restDepth=0,restOffset=null}={}) {
    if(!frame||!EDGES.includes(edge)||!ANCHORS.includes(anchor)||
        !Number.isFinite(length)||!Number.isFinite(depth)||length<=0||depth<=0)
        return null;
    const i=frame.inner, vertical=edge==='left'||edge==='right';
    const span=vertical?i.height:i.width, cross=vertical?i.width:i.height;
    const join=Math.min(tokens.geometry.panel.join, Math.floor((span-2*frame.radius)/8));
    const cornerJoin=(corner==='bottom-left'&&edge==='left'&&anchor==='end')||(corner==='top-left'&&edge==='top'&&anchor==='start')||(corner==='top-right'&&edge==='top'&&anchor==='end')||(corner==='bottom-right'&&edge==='bottom'&&anchor==='end');
    const maxLength=span-(cornerJoin?1:2)*(frame.radius+join+2);
    const l=Math.min(Math.round(length),maxLength), d=Math.min(Math.round(depth),Math.floor(cross*.68));
    if(join<2||l<24||d<16)return null;
    const min=frame.radius+join+2, max=span-min-l;
    const start=cornerJoin?(anchor==='start'?0:span-l):Number.isFinite(offset)?clamp(Math.round(offset),min,max):anchor==='start'?min:anchor==='end'?max:Math.round((min+max)/2);
    const x=edge==='right'?i.x+i.width:i.x;
    const y=edge==='bottom'?i.y+i.height:i.y;
    const origin=vertical?{x,y:y+start}:{x:x+start,y};
    // A small 2px overlap into the opaque frame avoids hairline seams.
    const overlap=2;
    const bounds=corner==='bottom-left'&&cornerJoin?{x:x-overlap,y:origin.y-join,width:d+join+overlap,height:l+join+overlap}
        :corner==='top-left'&&cornerJoin?{x:i.x-overlap,y:i.y-overlap,width:l+join+overlap,height:d+join+overlap}
        :corner==='top-right'&&cornerJoin?{x:origin.x-join,y:i.y-overlap,width:l+join+overlap,height:d+join+overlap}
        :corner==='bottom-right'&&cornerJoin?{x:origin.x-join,y:y-d-join,width:l+join+overlap,height:d+join+overlap}:vertical
        ? {x:edge==='left'?x-overlap:x-d,y:origin.y-join,width:d+overlap,height:l+2*join}
        : {x:origin.x-join,y:edge==='top'?y-overlap:y-d,width:l+2*join,height:d+overlap};
    const rl=clamp(Number(restLength)||0,0,l);
    const restCenter=Number.isFinite(restOffset)?clamp(restOffset-start,rl/2,l-rl/2):l/2;
    return Object.freeze({edge,anchor,...(cornerJoin?{corner}:{}),length:l,depth:d,restLength:rl,restCenter,restDepth:clamp(Number(restDepth)||0,0,d),join,overlap,origin:Object.freeze(origin),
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
    if(!layout||!Number.isFinite(progress)||(progress<=0&&!layout.restDepth))return false;
    const p=clamp(progress,0,1);
    // Both width and depth morph; centered at the fixed attachment point.
    const l=layout.restLength?layout.restLength+(layout.length-layout.restLength)*p:layout.length*(.64+.36*p);
    const d=layout.restDepth+(layout.depth-layout.restDepth)*p;
    if(layout.corner){
        // A single mirrored contour for all corner panels. Both joins are
        // tangent to their respective inner screen edges, including at p=0+.
        const left=layout.corner.endsWith('left'),top=layout.corner.startsWith('top');
        const vertical=layout.edge==='left';
        const w=vertical?d:l,h=vertical?l:d;
        const x=left?layout.origin.x:layout.origin.x+layout.length;
        const y=top?layout.origin.y:vertical?layout.origin.y+layout.length:layout.origin.y;
        const r=Math.min(tokens.geometry.panel.radius,w*.46,h*.46);
        const j=Math.min(layout.join,w-r,h-r),o=layout.overlap;
        const map=(u,v)=>[x+(left?u:-u),y+(top?v:-v)];
        const move=(u,v)=>cr.moveTo(...map(u,v)),line=(u,v)=>cr.lineTo(...map(u,v));
        const curve=(a,b,c,e,f,g)=>cr.curveTo(...map(a,b),...map(c,e),...map(f,g));
        move(-o,h+j);line(0,h+j);curve(0,h+j-j*K,j-j*K,h,j,h);
        line(w-r,h);curve(w-r+r*K,h,w,h-r+r*K,w,h-r);
        line(w,j);curve(w,j-j*K,w+j-j*K,0,w+j,0);
        line(w+j,-o);line(-o,-o);cr.closePath();return true;
    }
    const shift=layout.restLength?(layout.restCenter-layout.restLength/2)*(1-p):(layout.length-l)/2;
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
