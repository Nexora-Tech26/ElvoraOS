import {contour,interpolateContours,drawContour} from './shapes.mjs';
export const expressiveShapes=Object.freeze(['petal','rosette','blossom','softDiamond','wave']);
export const clamp01=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const smooth=t=>t*t*(3-2*t);
export function morphIndicator(phase,shape='petal'){
    const t=((phase%1)+1)%1;
    return interpolateContours(contour('ellipse',2,2),contour(shape,2,2),smooth(1-Math.abs(2*t-1)));
}
// A rounded large aperture morphs into a Material shape near the center.
// The directional offset stays small, and both endpoints fully uncover the desktop.
export function workspaceAperture(progress,shape,width,height,direction=0){
    const t=clamp01(progress),edge=Math.abs(2*t-1);
    const scale=3*smooth(edge);
    const shapeMix=smooth(1-edge);
    const points=interpolateContours(contour('squircle',2,2),contour(shape,2,2),shapeMix);
    const shift=Math.sign(direction)*width*.045*Math.sin(t*2*Math.PI);
    return points.map(([x,y])=>[width/2+shift+(x-1)*width/2*scale,height/2+(y-1)*height/2*scale]);
}
export function workspaceMaskOpacity(progress){
    const t=clamp01(progress);
    return .94*smooth(Math.min(1,t/.17,(1-t)/.17));
}
export function workspaceShape(index){
    return expressiveShapes[((Math.trunc(index)%expressiveShapes.length)+expressiveShapes.length)%expressiveShapes.length];
}
export function drawWorkspaceMask(cr,progress,shape,width,height,direction=0){
    drawContour(cr,workspaceAperture(progress,shape,width,height,direction));
    cr.rectangle(0,0,width,height);
}
export function wavePoints(width,value,phase=0){
    const end=Math.max(0,width)*clamp01(value);
    const n=Math.max(1,Math.ceil(end/3));
    return Array.from({length:n+1},(_,i)=>{
        const x=end*i/n;
        const envelope=Math.min(1,x/8,(end-x)/8);
        return [x,Math.sin(x/5-phase)*3.2*Math.max(0,envelope)];
    });
}
