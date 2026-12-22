import {attachmentLayout} from './attachment.mjs';
import {calendarLayout} from './calendar-layout.mjs';
import {workspaceRailLayout} from './workspaces.mjs';

export const controlSpec=Object.freeze({edge:'bottom',anchor:'end',corner:'bottom-right',length:440,depth:390});
export function controlLayout(frame){
    if(!frame||frame.inner.x<44)return null;
    const panel=attachmentLayout(frame,controlSpec);
    if(!panel||panel.length<330||panel.depth<300)return null;
    const i=frame.inner,calendar=calendarLayout(frame),workspace=workspaceRailLayout(frame);
    const width=Math.min(48,i.x-8),height=44;
    const y=(calendar?.button.y??i.y+i.height-8)-height-8;
    const reserved=i.y+i.height-y+8;
    if(i.height-reserved-(workspace?.reserved??0)<96)return null;
    return {panel,button:{x:Math.round((i.x-width)/2),y,width,height},
        content:{x:panel.origin.x+16,y:panel.origin.y-panel.depth+16,width:panel.length-32,height:panel.depth-32},reserved};
}

// Native state is authoritative. Unknown/missing/blocked hardware must not
// produce an enabled-looking placeholder or permit a write.
export function radioState({available,blocked,active,busy,error}={}){
    const enabled=available===true&&blocked===false&&typeof active==='boolean';
    return {active:enabled&&active,interactive:enabled&&!busy,
        subtitle:busy?'Changing…':error?'Operation failed':blocked===true?'Hardware blocked':
            !enabled?'Unavailable':active?'On':'Off'};
}
