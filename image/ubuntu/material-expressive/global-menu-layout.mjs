import {attachmentLayout} from './attachment.mjs';
import {systemMenuLayout} from './system-menu-layout.mjs';

export const ORBIT_UUID='global-menu@unmade.space';
export function globalMenuLayout(frame,preferredWidth=0){
    const system=systemMenuLayout(frame);if(!system||frame.width<480)return null;
    const i=frame.inner, left=system.button.x+system.button.width+8;
    const appRight=frame.width-12;
    const appMin=Math.min(112,Math.floor(frame.width*.19));
    const maxRight=appRight-appMin-12;
    const maxWidth=maxRight-left;
    if(maxWidth<100)return null;
    const width=Math.min(maxWidth,Math.max(100,Math.ceil(preferredWidth||Math.min(340,frame.width*.43))));
    const x=Math.max(left,Math.min(maxRight-width,Math.round((frame.width-width)/2)));
    const length=Math.min(420,i.width-2*(frame.radius+20));
    const spec={edge:'top',anchor:'center',offset:Math.round((frame.width-length)/2-i.x),length,depth:480};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<260||panel.depth<270)return null;
    const appX=x+width+12,y=system.button.y,height=system.button.height;
    return {spec,panel,button:{x,y,width,height},maxWidth,
        app:{x:appX,y,width:Math.max(1,appRight-appX),height},
        content:{x:panel.origin.x+16,y:panel.origin.y+14,width:panel.length-32,height:panel.depth-30}};
}
// The installed Orbit adapter tags every actual menu actor. Older images
// also use orbit-* (not the extension UUID) status-area role names.
export function providerEntries(statusArea){
    const entries=[];
    for(const [role,button] of Object.entries(statusArea??{})){
        const tagged=button?._elvoraOrbitRole===role;
        const match=role.match(/^(?:orbit|global-menu@unmade\.space)-(native|shortcut|fallback)-(\d+)$/)
            ??(tagged?role.match(/(?:^|-)(native|shortcut|fallback)-(\d+)$/):null);
        if(!match||!button?._globalMenuButton||button._globalMenuAppName||!button.container||button.visible===false)continue;
        if(match[1]==='fallback'&&Number(match[2])===0)continue; // app name has its own right slot
        entries.push({role,button,kind:match[1],rank:Number(match[2])});
    }
    const active=entries.filter(e=>e.kind!=='fallback');
    return (active.length?active:entries).sort((a,b)=>a.rank-b.rank);
}
export function nodeAt(specs,path){
    let nodes=specs,node=null;
    for(const index of path){
        if(!Array.isArray(nodes)||!Number.isInteger(index)||index<0||index>=nodes.length)return null;
        node=nodes[index];if(!node||node.separator||node.enabled===false)return null;
        nodes=node.children;
    }
    return node;
}
export function nodeSignature(node){
    return JSON.stringify([node?.label,node?.key??null,node?.accel??null,Boolean(node?.children),node?.ornament??null]);
}
export function currentAction(snapshot,source,path,signature,focus,originalFocus){
    if(!focus||focus!==originalFocus||!snapshot||snapshot.source!==source)return null;
    const node=nodeAt(snapshot.items,path);
    if(!node||node.children||nodeSignature(node)!==signature||typeof node.onActivate!=='function')return null;
    return node.onActivate;
}

export function globalDropdownLayout(frame,anchor){
    if(!frame||!Number.isFinite(anchor))return null;
    const i=frame.inner,length=Math.min(410,i.width-2*(frame.radius+24));
    const spec={edge:'top',length,depth:420,offset:anchor-i.x-length/2,restLength:50,restOffset:anchor};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<240||panel.depth<200)return null;
    return {spec,panel,content:{x:panel.origin.x+14,y:panel.origin.y+14,width:panel.length-28,height:panel.depth-28}};
}
