// Part 96 — monitor positions and sizes are Mutter logical stage coordinates.
// geometry_scale is resource density metadata, never a multiplier for struts.
import {frameGeometry} from './frame.mjs';

export function monitorLayout(monitors,primary=null) {
    if(!Array.isArray(monitors))return [];
    const primaryMatch=m=>m===primary||(primary&&Number.isInteger(primary.index)&&m.index===primary.index);
    const candidates=monitors.filter(m=>m&&Number.isInteger(m.x)&&Number.isInteger(m.y))
        .map(m=>{
            const geometry=frameGeometry(m.width,m.height);
            const scale=Number.isFinite(m.geometry_scale)&&m.geometry_scale>0?m.geometry_scale:1;
            return geometry?{monitor:m,geometry,scale,primary:Boolean(primaryMatch(m)),
                key:[m.x,m.y,m.width,m.height,scale].join(':'),
                orientation:m.width===m.height?'square':m.width>m.height?'landscape':'portrait'}:null;
        }).filter(Boolean).sort((a,b)=>Number(b.primary)-Number(a.primary));
    const accepted=[];
    for(const entry of candidates){
        const m=entry.monitor;
        // A mirrored/overlapping view must not double-paint or double-reserve.
        // Prefer the primary and leave ambiguous overlapping views to GNOME.
        if(accepted.some(({monitor:n})=>m.x<n.x+n.width&&n.x<m.x+m.width&&
            m.y<n.y+n.height&&n.y<m.y+m.height))continue;
        accepted.push(entry);
    }
    return accepted;
}
