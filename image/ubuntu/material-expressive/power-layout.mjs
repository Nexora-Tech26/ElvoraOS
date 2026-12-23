import {attachmentLayout} from './attachment.mjs';
import {mediaLayout} from './media-layout.mjs';

export const POWER_PROFILES=Object.freeze([
    {id:'power-saver',label:'Power saver',icon:'power-profile-power-saver-symbolic'},
    {id:'balanced',label:'Balanced',icon:'power-profile-balanced-symbolic'},
    {id:'performance',label:'Performance',icon:'power-profile-performance-symbolic'},
]);
export const SESSION_ACTIONS=Object.freeze([
    {id:'lock-screen',property:'can-lock-screen',label:'Lock',icon:'system-lock-screen-symbolic'},
    {id:'suspend',property:'can-suspend',label:'Suspend',icon:'weather-clear-night-symbolic'},
    {id:'logout',property:'can-logout',label:'Log out…',icon:'system-log-out-symbolic'},
    {id:'switch-user',property:'can-switch-user',label:'Switch user…',icon:'system-switch-user-symbolic'},
    {id:'restart',property:'can-restart',label:'Restart…',icon:'system-reboot-symbolic'},
    {id:'power-off',property:'can-power-off',label:'Power off…',icon:'system-shutdown-symbolic'},
]);
export function powerLayout(frame){
    const media=mediaLayout(frame);if(!media)return null;
    const i=frame.inner,width=26,height=48,y=media.button.y+media.button.height+8;
    const spec={edge:'right',anchor:'center',length:440,depth:440,restLength:44,restDepth:14,restOffset:y+height/2-i.y,offset:y+height/2-i.y-440/2};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<340||panel.depth<280||y+height>i.y+i.height-frame.radius)return null;
    return {spec,panel,button:{x:panel.origin.x-12,y,width,height},
        content:{x:panel.origin.x-panel.depth+16,y:panel.origin.y+16,width:panel.depth-42,height:panel.length-32}};
}
export function batteryState(present,percentage,state){
    if(present!==true||typeof percentage!=='number'||!Number.isFinite(percentage))
        return {available:false,percentage:null,label:present===false?'No battery detected':'Battery unavailable',icon:'ac-adapter-symbolic'};
    const pct=Math.min(100,Math.max(0,Math.round(percentage)));
    const labels={1:'Charging',2:'On battery',3:'Empty',4:'Fully charged',5:'Waiting to charge',6:'Waiting to discharge'};
    const icon=state===4?'battery-level-100-charged-symbolic':`battery-level-${10*Math.floor(pct/10)}${state===1?'-charging':''}-symbolic`;
    return {available:true,percentage:pct,label:labels[state]??'Battery',icon};
}
export function profileState(profiles,active,busy=false){
    const ids=new Set((Array.isArray(profiles)?profiles:[]).map(p=>{
        const v=p?.Profile;return typeof v==='string'?v:v?.deep_unpack?.();
    }));
    return POWER_PROFILES.map(p=>({...p,available:ids.has(p.id)&&!busy,active:p.id===active&&ids.has(p.id)}));
}

const fallbackIcons=Object.freeze({
    'power-profile-power-saver-symbolic':'battery-low-symbolic',
    'power-profile-balanced-symbolic':'preferences-system-symbolic',
    'power-profile-performance-symbolic':'utilities-system-monitor-symbolic',
    'system-lock-screen-symbolic':'changes-prevent-symbolic',
    'weather-clear-night-symbolic':'weather-clear-night-symbolic',
    'system-log-out-symbolic':'application-exit-symbolic',
    'system-switch-user-symbolic':'system-users-symbolic',
    'system-reboot-symbolic':'view-refresh-symbolic',
    'system-shutdown-symbolic':'system-shutdown-symbolic',
    'ac-adapter-symbolic':'battery-full-charged-symbolic',
});
export function powerIconNames(icon){
    const fallback=fallbackIcons[icon]??(icon.startsWith('battery-')?'battery-symbolic':'preferences-system-symbolic');
    return [...new Set([icon,fallback,'image-missing-symbolic'])];
}
