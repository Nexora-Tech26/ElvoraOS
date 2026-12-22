import {attachmentLayout} from './attachment.mjs';
import {controlLayout} from './control-layout.mjs';
import {calendarLayout} from './calendar-layout.mjs';
import {workspaceRailLayout} from './workspaces.mjs';
export const notificationSpec=Object.freeze({edge:'top',anchor:'end',corner:'top-right',length:420,depth:520});
export function notificationLayout(frame){
    if(!frame||frame.inner.x<44)return null;
    const panel=attachmentLayout(frame,notificationSpec);
    if(!panel||panel.length<280||panel.depth<240)return null;
    const i=frame.inner,w=Math.min(48,i.x-8),h=44;
    const y=(controlLayout(frame)?.button.y??calendarLayout(frame)?.button.y??i.y+i.height-8)-h-8;
    const reserved=i.y+i.height-y+8;
    if(i.height-reserved-(workspaceRailLayout(frame)?.reserved??0)<96)return null;
    return {panel,button:{x:Math.round((i.x-w)/2),y,width:w,height:h},reserved,
        content:{x:panel.origin.x+16,y:panel.origin.y+16,width:panel.length-32,height:panel.depth-32}};
}
export function notificationGroups(sources,limit=64){
    let remaining=Math.max(0,limit);
    return sources.map(source=>{
        const items=[...source.notifications].reverse().slice(0,remaining);
        remaining-=items.length;return {source,items};
    }).filter(g=>g.items.length);
}
