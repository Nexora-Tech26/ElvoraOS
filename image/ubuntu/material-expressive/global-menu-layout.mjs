import {attachmentLayout} from './attachment.mjs';
import {systemMenuLayout} from './system-menu-layout.mjs';

export const ORBIT_UUID='global-menu@unmade.space';
export function globalMenuLayout(frame){
    const system=systemMenuLayout(frame);if(!system)return null;
    const i=frame.inner,x=system.button.x+system.button.width+8;
    const maxRight=Math.floor(frame.width/2)-48;
    const width=Math.min(210,maxRight-x);
    if(width<90)return null;
    const spec={edge:'top',anchor:'start',offset:x-i.x,length:360,depth:480};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<260||panel.depth<270)return null;
    return {spec,panel,button:{x,y:system.button.y,width,height:system.button.height},
        content:{x:panel.origin.x+16,y:panel.origin.y+14,width:panel.length-32,height:panel.depth-30}};
}
export function providerEntries(statusArea){
    const entries=[];
    for(const [role,button] of Object.entries(statusArea??{})){
        const match=role.match(/^global-menu@unmade\.space-(native|shortcut|fallback)-(\d+)$/);
        if(!match||!button?._globalMenuButton||!button.visible||!button.container||
            typeof button.elvoraMenuSnapshot!=='function')continue;
        entries.push({role,button,kind:match[1],rank:Number(match[2])});
    }
    const active=entries.filter(e=>e.kind!=='fallback');
    // Keep Orbit's real native fallback in-place when no app-specific menu exists.
    if(!active.length)return [];
    return [...entries.filter(e=>e.kind==='fallback'&&e.rank===0),...active.sort((a,b)=>a.rank-b.rank)];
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
