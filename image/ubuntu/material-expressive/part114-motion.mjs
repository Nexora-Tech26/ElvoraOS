import {contour,interpolateContours,drawContour} from './shapes.mjs';
export const expressiveShapes=Object.freeze(['petal','rosette','blossom','softDiamond','wave']);
export const clamp01=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const smooth=t=>t*t*(3-2*t);
export function morphIndicator(phase,shape='petal'){
    const t=((phase%1)+1)%1;
    return interpolateContours(contour('ellipse',2,2),contour(shape,2,2),smooth(1-Math.abs(2*t-1)));
}
export function workspaceAperture(progress,shape,width,height){
    const t=clamp01(progress);
    const scale=3*smooth(Math.abs(2*t-1));
    return contour(shape,2,2).map(([x,y])=>[width/2+(x-1)*width/2*scale,height/2+(y-1)*height/2*scale]);
}
export function drawWorkspaceMask(cr,progress,shape,width,height){
    drawContour(cr,workspaceAperture(progress,shape,width,height));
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
