// Part 116: bound the folder panel to the same inner edge as the taskbar.
import {attachmentLayout} from './attachment.mjs';
export function folderLayout(frame,anchor,vertical=true){
    if(!frame||!anchor||![anchor.x,anchor.y,anchor.width,anchor.height].every(Number.isFinite))return null;
    const i=frame.inner,center=vertical?anchor.y+anchor.height/2-i.y:anchor.x+anchor.width/2-i.x;
    const length=vertical?368:340,depth=vertical?350:368;
    const spec={edge:vertical?'left':'bottom',length,depth,offset:center-length/2,restLength:Math.min(40,vertical?anchor.height:anchor.width),restOffset:center};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<220||panel.depth<220)return null;
    const pad=14;
    const content=vertical
        ?{x:panel.origin.x+pad,y:panel.origin.y+pad,width:panel.depth-2*pad,height:panel.length-2*pad}
        :{x:panel.origin.x+pad,y:panel.origin.y-panel.depth+pad,width:panel.length-2*pad,height:panel.depth-2*pad};
    return {spec,panel,content};
}
