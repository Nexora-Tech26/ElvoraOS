import {attachmentLayout} from './attachment.mjs';
export const calendarSpec=Object.freeze({edge:'left',anchor:'end',corner:'bottom-left',length:490,depth:360});
export function calendarLayout(frame){
    if(!frame||frame.inner.x<44)return null;
    const panel=attachmentLayout(frame,calendarSpec);
    if(!panel||panel.length<390||panel.depth<300)return null;
    const i=frame.inner,width=Math.min(56,i.x-8),height=48;
    return {panel,button:{x:Math.round((i.x-width)/2),y:i.y+i.height-height-8,width,height},
        content:{x:panel.origin.x+16,y:panel.origin.y+16,width:panel.depth-32,height:panel.length-32},
        reserved:height+16};
}
export function localDayRange(date){
    const begin=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    const end=new Date(begin);end.setDate(end.getDate()+1);
    return {begin,end};
}
