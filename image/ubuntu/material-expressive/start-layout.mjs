import {attachmentLayout} from './attachment.mjs';
export const SETTINGS_PANELS=Object.freeze([
    ['Wi-Fi','gnome-wifi-panel.desktop','wifi wireless network internet'],
    ['Bluetooth','gnome-bluetooth-panel.desktop','pair headphones devices'],
    ['Display','gnome-display-panel.desktop','monitor screen resolution brightness scaling refresh'],
    ['Sound','gnome-sound-panel.desktop','audio volume speakers microphone'],
    ['Power','gnome-power-panel.desktop','battery energy sleep performance'],
    ['Network','gnome-network-panel.desktop','ethernet vpn proxy internet'],
    ['Appearance','gnome-appearance-panel.desktop','theme color wallpaper dark light'],
    ['Keyboard','gnome-keyboard-panel.desktop','shortcut input layout'],
    ['Mouse & Touchpad','gnome-mouse-panel.desktop','pointer trackpad gestures'],
    ['Privacy & Security','gnome-privacy-panel.desktop','privacy security permissions'],
    ['Notifications','gnome-notifications-panel.desktop','alerts do not disturb'],
    ['Search','gnome-search-panel.desktop','index files results'],
    ['Users','gnome-users-panel.desktop','account password login'],
    ['Date & Time','gnome-datetime-panel.desktop','clock timezone date time'],
    ['Accessibility','gnome-universal-access-panel.desktop','contrast disability zoom'],
    ['Region & Language','gnome-region-panel.desktop','language locale region'],
    ['Printers','gnome-printers-panel.desktop','printer printing'],
    ['Applications','gnome-applications-panel.desktop','apps permission default'],
    ['Multitasking','gnome-multitasking-panel.desktop','workspace windows'],
    ['System','gnome-system-panel.desktop','about version update system'],
]);
export function startLayout(frame){
    if(!frame||frame.width<560||frame.height<480)return null;
    const i=frame.inner,center=frame.width/2;
    const length=Math.min(640,i.width-2*(frame.radius+28));
    const spec={edge:'bottom',anchor:'center',offset:Math.round(center-i.x-length/2),length,depth:580,restLength:72,restDepth:26};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<360||panel.depth<280)return null;
    const width=72,height=30;
    return {spec,panel,button:{x:Math.round(center-width/2),y:panel.origin.y-panel.restDepth+2,width,height},
        content:{x:panel.origin.x+16,y:panel.origin.y-panel.depth+52,width:panel.length-32,height:panel.depth-68}};
}
export function startButtonPosition(layout,progress){
    const p=Math.max(0,Math.min(1,progress));
    return {x:layout.button.x,y:Math.round(layout.panel.origin.y-layout.panel.restDepth-(layout.panel.depth-layout.panel.restDepth)*p+2)};
}
export function normalizeSearch(s){return String(s??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ł/g,'l').trim();}
export function searchTerms(s){return normalizeSearch(s).split(/\s+/).filter(Boolean).slice(0,12);}
export function rankItems(items,query,limit=12){
    const terms=searchTerms(query),q=normalizeSearch(query);
    return items.map(item=>{
        const name=normalizeSearch(item.name),hay=normalizeSearch([item.name,item.keywords,item.id].join(' '));
        if(!terms.every(t=>hay.includes(t)))return null;
        return {item,score:name===q?0:name.startsWith(q)?1:terms.every(t=>name.includes(t))?2:3};
    }).filter(Boolean).sort((a,b)=>a.score-b.score||a.item.name.localeCompare(b.item.name)).slice(0,limit).map(r=>r.item);
}

// Responsive icon grid, including narrow portrait and small logical displays.
export function startGrid(width){
    const columns=Math.max(2,Math.min(5,Math.floor((width+6)/108)));
    const tile=Math.max(60,Math.floor((width-6*(columns-1)-8)/columns));
    return {columns,tile};
}

export function spotlightLayout(frame){
    if(!frame||frame.width<560||frame.height<480)return null;
    const i=frame.inner,length=Math.min(648,i.width-2*(frame.radius+28));
    const spec={edge:'top',anchor:'center',length,depth:470,offset:Math.round((frame.width-length)/2-i.x)};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<360||panel.depth<260)return null;
    return {spec,panel,button:{x:0,y:0,width:1,height:1},
        content:{x:panel.origin.x+16,y:panel.origin.y+16,width:panel.length-32,height:panel.depth-32}};
}
