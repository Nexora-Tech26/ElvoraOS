import {startLayout,startButtonPosition} from '../image/ubuntu/material-expressive/start-layout.mjs';
import {globalMenuLayout} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {systemMenuLayout} from '../image/ubuntu/material-expressive/system-menu-layout.mjs';
import {controlLayout} from '../image/ubuntu/material-expressive/control-layout.mjs';
import {mediaLayout} from '../image/ubuntu/material-expressive/media-layout.mjs';
import {powerLayout} from '../image/ubuntu/material-expressive/power-layout.mjs';
import {notificationLayout} from '../image/ubuntu/material-expressive/notification-layout.mjs';
import {calendarLayout} from '../image/ubuntu/material-expressive/calendar-layout.mjs';
import {frameGeometry,traceFrame} from '../image/ubuntu/material-expressive/frame.mjs';
import {attachmentLayout,traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
function path(fn){
    const commands=[];
    fn(new Proxy({}, {get:(_,name)=>(...args)=>commands.push([name,...args])}));
    return commands;
}
const fixtures=[];
for(const [w,h] of [[640,480],[480,640],[320,240]]){
    const g=frameGeometry(w,h);
    fixtures.push({g,path:path(cr=>traceFrame(cr,g)),panels:['left','right','top','bottom'].map(edge=>{
        const layout=attachmentLayout(g,{edge,length:160,depth:100});
        return {layout,paths:[0,.25,.5,1].map(p=>path(cr=>traceAttachment(cr,layout,p)))};
    })});
}
const g=frameGeometry(1280,720);
const actual=[['Start',startLayout(g)],['System menu',systemMenuLayout(g)],['Global menu',globalMenuLayout(g)],['Control Center',controlLayout(g)],['Calendar',calendarLayout(g)],['Notifications',notificationLayout(g)],['Media & display',mediaLayout(g)],['Power',powerLayout(g)]];
fixtures.push({g,path:path(cr=>traceFrame(cr,g)),panels:actual.map(([name,layout])=>({
    name,layout:layout.panel,button:layout.button,content:layout.content,
    openButton:name==='Start'?startButtonPosition(layout,1):null,
    paths:[0,.25,.5,1].map(p=>path(cr=>traceAttachment(cr,layout.panel,p)))
}))});
console.log(JSON.stringify(fixtures));
