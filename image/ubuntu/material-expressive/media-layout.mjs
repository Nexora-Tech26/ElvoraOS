import {attachmentLayout} from './attachment.mjs';

// Reserve the lower half of the button pair for Part 105 (Power).
export function mediaLayout(frame){
    if(!frame||frame.width<480||frame.height<400)return null;
    const i=frame.inner, width=26,height=48;
    const y=Math.round(i.y+i.height/2-height-4);
    const spec={edge:'right',anchor:'center',length:410,depth:340,restLength:44,restDepth:14,restOffset:y+height/2-i.y,offset:y+height/2-i.y-410/2};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<340||panel.depth<280)return null;
    return {spec,panel,button:{x:panel.origin.x-12,y,width,height},
        content:{x:panel.origin.x-panel.depth+16,y:panel.origin.y+16,width:panel.depth-42,height:panel.length-32}};
}
export function normalized(value){
    return typeof value==='number'&&Number.isFinite(value)?Math.min(1,Math.max(0,value)):null;
}
export function volumeState(stream,max){
    if(!stream||!Number.isFinite(max)||max<=0||!Number.isFinite(stream.volume))return {available:false,value:0,muted:false};
    return {available:true,value:normalized(stream.volume/max),muted:Boolean(stream.is_muted)};
}
