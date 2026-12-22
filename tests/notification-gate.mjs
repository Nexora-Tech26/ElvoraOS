import assert from 'node:assert/strict';
import {notificationGroups,notificationLayout} from '../image/ubuntu/material-expressive/notification-layout.mjs';
import {calendarLayout} from '../image/ubuntu/material-expressive/calendar-layout.mjs';
import {controlLayout} from '../image/ubuntu/material-expressive/control-layout.mjs';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {traceAttachment,attachmentLayout} from '../image/ubuntu/material-expressive/attachment.mjs';
const a={title:'A',notifications:[1,2,3]},b={title:'B',notifications:[4,5]},empty={notifications:[]};
assert.deepEqual(notificationGroups([a,empty,b],4).map(g=>g.items),[[3,2,1],[5]]);
assert.deepEqual(notificationGroups([empty]),[]);
for(const [w,h] of [[1920,1080],[1366,768],[1080,1920]]){
 const frame=frameGeometry(w,h),layout=notificationLayout(frame),calendar=calendarLayout(frame),control=controlLayout(frame);
 assert(layout&&calendar&&control);
 assert.equal(layout.panel.corner,'top-right');
 assert.equal(layout.panel.origin.x+layout.panel.length,frame.inner.x+frame.inner.width);
 assert.equal(layout.panel.origin.y,frame.inner.y);
 assert(layout.button.y+layout.button.height<control.button.y);
 const panel=calendar.panel;
 assert.equal(panel.origin.y+panel.length,frame.inner.y+frame.inner.height);
 assert.equal(panel.origin.x,frame.inner.x);
 for(const progress of [.05,.4,1]){
  const coords=[];const cr=new Proxy({}, {get:()=> (...args)=>coords.push(args)});
  assert(traceAttachment(cr,panel,progress));assert(coords.flat().every(Number.isFinite));
  assert(coords.some(p=>p.includes(frame.inner.y+frame.inner.height+2)));
  for(const p of coords)for(let i=0;i<p.length;i+=2){
    assert(p[i]>=panel.bounds.x-.001&&p[i]<=panel.bounds.x+panel.bounds.width+.001);
    assert(p[i+1]>=panel.bounds.y-.001&&p[i+1]<=panel.bounds.y+panel.bounds.height+.001);
  }
 }
 const preview=attachmentLayout(frame,{edge:'left',offset:200,length:200,depth:300});
 assert.equal(preview.origin.y,frame.inner.y+200);
}
assert.equal(notificationLayout(frameGeometry(320,240)),null);
console.log('ELVORA_NOTIFICATION_GATE_OK');
