// Part 93: logical-pixel geometry shared by the Shell renderer and future panels.
import {tokens} from './foundation.mjs';
const K = 0.5522847498307936;
export function frameGeometry(width,height) {
    if (!Number.isInteger(width)||!Number.isInteger(height)||width<160||height<120)
        return null;
    const {left,top,right,bottom,innerRadius}=tokens.geometry.frame;
    const scale=Math.min(1,width/640,height/480);
    const l=Math.max(1,Math.round(left*scale)), t=Math.max(1,Math.round(top*scale));
    const r=Math.max(1,Math.round(right*scale)), b=Math.max(1,Math.round(bottom*scale));
    const inner={x:l,y:t,width:width-l-r,height:height-t-b};
    const radius=Math.min(Math.round(innerRadius*scale),inner.width/2,inner.height/2);
    const a=t+Math.ceil(radius), z=height-b-Math.ceil(radius);
    // Non-overlapping Cairo surfaces: no full-monitor RGBA texture or seams.
    const slices=[
        {edge:'top',x:0,y:0,width,height:a},
        {edge:'bottom',x:0,y:z,width,height:height-z},
        {edge:'left',x:0,y:a,width:l,height:z-a},
        {edge:'right',x:width-r,y:a,width:r,height:z-a},
    ];
    return {width,height,inner,radius,slices};
}
export function traceFrame(cr,g) {
    cr.rectangle(0,0,g.width,g.height);
    // Inner contour is counter-wound, so default nonzero fill cuts it out.
    const {x,y,width,height}=g.inner, r=g.radius, k=r*K, X=x+width,Y=y+height;
    cr.moveTo(x+r,y);
    cr.curveTo(x+r-k,y,x,y+r-k,x,y+r);
    cr.lineTo(x,Y-r);
    cr.curveTo(x,Y-r+k,x+r-k,Y,x+r,Y);
    cr.lineTo(X-r,Y);
    cr.curveTo(X-r+k,Y,X,Y-r+k,X,Y-r);
    cr.lineTo(X,y+r);
    cr.curveTo(X,y+r-k,X-r+k,y,X-r,y);
    cr.closePath();
}
export function frameColor(data,mode) {
    const fallback=tokens.palette[mode==='light'?'light':'dark'].frame;
    const color=data?.active?.frame;
    return data?.version===1&&data.mode===mode&&typeof color==='string'&&/^#[a-f0-9]{6}$/i.test(color)
        ? color.toUpperCase():fallback;
}
