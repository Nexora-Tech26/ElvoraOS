import assert from 'node:assert/strict';
import fs from 'node:fs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
import {startLayout,startButtonPosition} from '../image/ubuntu/material-expressive/start-layout.mjs';
import {calendarLayout} from '../image/ubuntu/material-expressive/calendar-layout.mjs';
import {controlLayout} from '../image/ubuntu/material-expressive/control-layout.mjs';
import {systemMenuLayout} from '../image/ubuntu/material-expressive/system-menu-layout.mjs';
import {globalMenuLayout} from '../image/ubuntu/material-expressive/global-menu-layout.mjs';
import {notificationLayout} from '../image/ubuntu/material-expressive/notification-layout.mjs';
import {mediaLayout} from '../image/ubuntu/material-expressive/media-layout.mjs';
import {powerLayout} from '../image/ubuntu/material-expressive/power-layout.mjs';
import {workspaceRailLayout} from '../image/ubuntu/material-expressive/workspaces.mjs';
import {verticalGeometry,verticalBounds} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
import {registerFramePanelAccess,framePanelOpen,closeFramePanels,registerPreviewCloser,closeTaskbarPreviews} from '../image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-state.mjs';
const intersects=(a,b)=>a.x<b.x+b.width&&b.x<a.x+a.width&&a.y<b.y+b.height&&b.y<a.y+a.height;
for(const [w,h] of [[1920,1080],[1366,768],[1024,768],[1080,1920],[2560,1440],[640,480]]){
    const f=frameGeometry(w,h),i=f.inner;
    const c=calendarLayout(f),q=controlLayout(f),n=notificationLayout(f),s=startLayout(f),k=systemMenuLayout(f),m=mediaLayout(f),p=powerLayout(f),rail=workspaceRailLayout(f);
    const layouts=[c,q,n,s,k,m,p,globalMenuLayout(f)].filter(Boolean);
    const lane={x:0,y:0,left:i.x,top:i.y,innerHeight:i.height,radius:f.radius,calendarReserved:c?.reserved,controlReserved:q?.reserved,notificationReserved:n?.reserved,workspaceReserved:rail?.reserved};
    const dock=verticalGeometry(lane,{}, {launcher:false,apps:true,folders:false});
    const buttons=layouts.map(l=>l.button);
    const app=globalMenuLayout(f)?.app;if(app)buttons.push(app);
    if(rail)buttons.push(rail);
    if(dock)buttons.push(verticalBounds(lane,dock,dock.height));
    for(let a=0;a<buttons.length;a++){
        const r=buttons[a];assert(r.x>=0&&r.y>=0&&r.x+r.width<=w&&r.y+r.height<=h,JSON.stringify(r));
        for(let b=a+1;b<buttons.length;b++)assert(!intersects(r,buttons[b]),`overlap ${w}x${h}: ${JSON.stringify([r,buttons[b]])}`);
    }
    for(const l of layouts){
        const {bounds}=l.panel;
        for(const progress of [0,.03,.2,.6,1]){
            const calls=[];traceAttachment(new Proxy({}, {get:()=> (...args)=>calls.push(args)}),l.panel,progress);
            for(const args of calls)for(let a=0;a<args.length;a+=2){
                assert(args[a]>=bounds.x-.001&&args[a]<=bounds.x+bounds.width+.001);
                assert(args[a+1]>=bounds.y-.001&&args[a+1]<=bounds.y+bounds.height+.001);
            }
        }
        assert(l.content.x>=i.x&&l.content.y>=i.y);
        assert(l.content.x+l.content.width<=i.x+i.width&&l.content.y+l.content.height<=i.y+i.height);
    }
    if(q){assert.equal(q.panel.corner,'bottom-right');assert.equal(q.panel.origin.x+q.panel.length,i.x+i.width);}
    if(k){assert.equal(k.panel.corner,'top-left');assert.equal(k.panel.origin.x,i.x);}
    if(s){
        const open=startButtonPosition(s,1);
        assert.equal(open.y,s.panel.origin.y-s.panel.depth+2);
        assert(open.y+s.button.height<s.content.y);
        assert(traceAttachment(new Proxy({}, {get:()=>()=>{}}),s.panel,0),'closed Start has a contour');
    }
}
let opened=true,preview=true;
const unregister=registerFramePanelAccess(()=>opened,()=>{opened=false;});
const unregisterPreview=registerPreviewCloser(()=>{preview=false;});
assert(framePanelOpen());closeFramePanels();assert(!framePanelOpen());
closeTaskbarPreviews();assert(!preview);unregister();unregisterPreview();
const launcher=fs.readFileSync('image/ubuntu/extensions/elvora-launcher@nexora-tech26/extension.js','utf8');
assert(launcher.includes("this._vertical ? 'elvora-taskbar-button' : 'button elvora-taskbar-button'"));
assert(launcher.includes("island.remove_style_class_name('popup-menu-content')"));
const renderer=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-renderer.js','utf8');
assert(renderer.includes('this._panelLease.sync(complete'));
assert(!renderer.includes('new DynamicNotch'));
console.log('ELVORA_FRAME_POLISH_GATE_OK');
