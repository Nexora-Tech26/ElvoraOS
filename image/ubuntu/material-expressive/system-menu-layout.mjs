import {attachmentLayout} from './attachment.mjs';

export const SYSTEM_SHORTCUTS=Object.freeze([
    {label:'System information',icon:'help-about-symbolic',ids:['gnome-system-panel.desktop','gnome-info-overview-panel.desktop']},
    {label:'Settings',icon:'emblem-system-symbolic',ids:['org.gnome.Settings.desktop','gnome-control-center.desktop']},
    {label:'Software',icon:'system-software-install-symbolic',ids:['org.gnome.Software.desktop','snap-store_snap-store.desktop']},
    {label:'Files',icon:'folder-symbolic',ids:['org.gnome.Nautilus.desktop']},
    {label:'System Monitor',icon:'utilities-system-monitor-symbolic',ids:['org.gnome.SystemMonitor.desktop','gnome-system-monitor.desktop']},
    {label:'Extensions',icon:'application-x-addon-symbolic',ids:['org.gnome.Extensions.desktop','com.mattjakeman.ExtensionManager.desktop']},
]);
export function systemMenuLayout(frame){
    if(!frame)return null;
    const i=frame.inner,spec={edge:'top',anchor:'start',corner:'top-left',length:320,depth:480};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<260||panel.depth<270||i.y<24)return null;
    const height=Math.min(32,i.y-4),width=68;
    return {spec,panel,button:{x:panel.origin.x,y:Math.round((i.y-height)/2),width,height},
        content:{x:panel.origin.x+16,y:panel.origin.y+14,width:panel.length-32,height:panel.depth-30}};
}
export function actionAvailable(actions,action,session){
    return Boolean(session?.hasWindows&&!session.isLocked&&!session.isGreeter&&actions?.[action.property.replace(/-([a-z])/g,(_m,c)=>c.toUpperCase())]);
}
export function resolveShortcut(shortcut,lookup){
    for(const id of shortcut.ids){const app=lookup(id);if(app)return app;}
    return null;
}
