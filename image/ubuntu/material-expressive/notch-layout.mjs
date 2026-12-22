import {attachmentLayout} from './attachment.mjs';

export const NOTCH_TABS=Object.freeze(['Clock','Clipboard','Media','Activity']);
export function notchLayout(frame){
    if(!frame||frame.width<560||frame.height<480||frame.inner.y<24)return null;
    const i=frame.inner,center=frame.width/2,width=80,height=Math.min(30,i.y);
    const length=Math.min(440,i.width-2*(frame.radius+28));
    const spec={edge:'top',anchor:'center',offset:Math.round(center-i.x-length/2),length,depth:390};
    const panel=attachmentLayout(frame,spec);
    if(!panel||panel.length<320||panel.depth<280)return null;
    return {spec,panel,button:{x:Math.round(center-width/2),y:i.y-height,width,height},
        content:{x:panel.origin.x+14,y:panel.origin.y+8,width:panel.length-28,height:panel.depth-24}};
}
export function insideNotch(layout,x,y){
    return [layout.button,layout.panel.bounds].some(r=>x>=r.x&&y>=r.y&&x<=r.x+r.width&&y<=r.y+r.height);
}
export function formatRemaining(ms){
    const sec=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(sec/60);
    return String(m).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
}
export class TimerModel{
    constructor(minutes=5){this.setMinutes(minutes);}
    setMinutes(minutes){
        if(!Number.isInteger(minutes)||minutes<1||minutes>99)return false;
        this.duration=minutes*60000;this.remaining=this.duration;this.deadline=null;this.state='idle';return true;
    }
    start(now){
        if(this.state==='running'||!Number.isFinite(now))return false;
        if(this.state==='finished')this.remaining=this.duration;
        this.deadline=now+this.remaining;this.state='running';return true;
    }
    tick(now){
        if(this.state!=='running')return false;
        this.remaining=Math.max(0,this.deadline-now);
        if(this.remaining===0){this.deadline=null;this.state='finished';return true;}
        return false;
    }
    pause(now){
        if(this.state!=='running')return false;
        if(this.tick(now))return false;
        this.deadline=null;this.state='paused';return true;
    }
    reset(){this.remaining=this.duration;this.deadline=null;this.state='idle';}
}
export function selectPlayer(players){
    const safe=(Array.isArray(players)?players:[]).filter(p=>{
        try{return p.canPlay&&p._playerProxy?.g_name_owner;}catch(_){return false;}
    });
    return safe.find(p=>p.status==='Playing')??safe[0]??null;
}
export function mediaCapabilities(player){
    try{
        const proxy=player?._playerProxy,live=Boolean(proxy?.g_name_owner&&proxy.CanControl);
        return {play:live&&(player.status==='Playing'?Boolean(proxy.CanPause):Boolean(proxy.CanPlay)),
            previous:live&&Boolean(player.canGoPrevious),next:live&&Boolean(player.canGoNext)};
    }catch(_){return {play:false,previous:false,next:false};}
}
