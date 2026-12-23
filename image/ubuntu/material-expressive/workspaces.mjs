// Part 99 — bounded workspace rail and deterministic paging.
export function workspaceRailLayout(frame){
    if(!frame||frame.inner.x<36)return null;
    const i=frame.inner,size=Math.min(32,i.x-10),gap=4;
    const capacity=Math.min(4,Math.floor((i.height*.23-10)/(size+gap)));
    if(capacity<2)return null;
    const height=capacity*(size+gap)-gap;
    return {x:Math.round((i.x-size)/2),y:i.y+6,width:size,height,size,gap,capacity,
        reserved:height+12};
}
export function workspaceWindow(count,active,capacity){
    if(!Number.isInteger(count)||count<=0||!Number.isInteger(capacity)||capacity<=0)return {indices:[],overflow:false};
    const current=Math.max(0,Math.min(count-1,Number.isInteger(active)?active:0));
    const overflow=false; // page with the wheel or arrow keys; no overview shortcut
    const slots=Math.min(count,capacity);
    const start=Math.max(0,Math.min(count-slots,current-Math.floor(slots/2)));
    return {indices:Array.from({length:slots},(_,i)=>start+i),overflow};
}
export function adjacentWorkspace(count,active,direction){
    if(!Number.isInteger(count)||count<1||!Number.isInteger(active)||![-1,1].includes(direction))return null;
    const next=active+direction;
    return next>=0&&next<count?next:null;
}
