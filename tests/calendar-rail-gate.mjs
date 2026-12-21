import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {calendarLayout,calendarSpec,localDayRange} from '../image/ubuntu/material-expressive/calendar-layout.mjs';
import {verticalBounds,verticalGeometry} from '../image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
import {parseColor} from '../image/ubuntu/material-expressive/motion.mjs';
for(const [w,h] of [[1920,1080],[1080,1920],[1280,720],[640,480]]){
    const g=frameGeometry(w,h),l=calendarLayout(g);
    if(!l)continue;
    assert(l.button.x+l.button.width<=g.inner.x);
    assert(l.content.x>=g.inner.x);assert(l.content.y+l.content.height<=g.inner.y+g.inner.height);
    const lane={x:0,y:0,left:g.inner.x,top:g.inner.y,innerHeight:g.inner.height,radius:g.radius,calendarReserved:l.reserved,workspaceReserved:144};
    const dock=verticalGeometry(lane);if(dock){const b=verticalBounds(lane,dock,dock.height);assert(b.y+b.height<=l.button.y);}
}
assert.equal(calendarLayout(frameGeometry(320,240)),null);
const range=localDayRange(new Date(2026,11,31,16,30));
assert.equal(range.begin.getHours(),0);assert.equal(range.end.getFullYear(),2027);assert.equal(range.end.getHours(),0);
class Actor{
    constructor(props={}){Object.assign(this,props);this.handlers=new Map();this.children=[];this.next=1;this.visible=props.visible??true;this.clutter_text={};}
    connect(n,f){const id=this.next++;this.handlers.set(id,[n,f]);return id;}
    disconnect(id){assert(this.handlers.delete(id));}
    emit(n,...args){for(const [name,f] of [...this.handlers.values()])if(name===n)f(this,...args);}
    set_position(x,y){this.x=x;this.y=y;}
    set_size(width,height){this.width=width;this.height=height;}
    set_style(style){this.style=style;}
    add_child(a){this.children.push(a);a.parent=this;}
    set_child_above_sibling(){}
    contains(a){return this.children.includes(a);}
    hide(){this.visible=false;this.emit('notify::visible');}
    show(){this.visible=true;this.emit('notify::visible');}
    destroy_all_children(){for(const c of [...this.children])c.destroy();}
    destroy(){this.destroyed=true;this.destroy_all_children();if(this.parent)this.parent.children.splice(this.parent.children.indexOf(this),1);this.handlers.clear();}
}
const leaseSrc=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/native-clock-lease.js','utf8').replace('export class','class');
const Lease=vm.runInNewContext(leaseSrc+'\nNativeClockLease');
const lease=new Lease(),native=new Actor();
lease.sync(native);assert(!native.visible);native.show();assert(!native.visible);
lease.release();assert(native.visible);assert.equal(native.handlers.size,0);
const hidden=new Actor({visible:false});lease.sync(hidden);lease.release();assert(!hidden.visible);
class NativeCalendar extends Actor {setEventSource(source){this.source=source;}setDate(date){this.date=date;}updateTimeZone(){}}
class Source extends Actor {
    constructor(){super();this.hasCalendars=true;this.isLoading=false;this.events=[{summary:'Real test event',date:new Date(2026,11,21,10)}];}
    getEvents(begin,end){assert(end>begin);return this.events;}
}
class Panel{
    constructor(root,geometry,color,onFailure,onProgress){this.onProgress=onProgress;}
    show(spec){assert.equal(spec.edge,'left');this.onProgress(1);return true;}
    close(){this.onProgress(0);}
    reset(){}
    destroy(){this.destroyed=true;}
    setColor(){}
}
const stage=new Actor();
const src=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/calendar-rail.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const Rail=vm.runInNewContext(src+'\nCalendarRail',{Clutter:{Orientation:{VERTICAL:1}},GLib:{DateTime:{new_now_local:()=>({format:f=>f})}},GnomeDesktop:{WallClock:Actor},St:{Button:Actor,BoxLayout:Actor,Label:Actor},Pango:{EllipsizeMode:{END:1}},Calendar:{Calendar:NativeCalendar,DBusEventSource:Source},AttachedPanel:Panel,calendarLayout,calendarSpec,localDayRange,parseColor,global:{stage}});
const root=new Actor();const rail=new Rail(root,frameGeometry(1920,1080),'#211D29',()=>assert.fail('unexpected fallback'));
rail.open();assert(rail._content.visible);assert.equal(stage.handlers.size,1);
assert(rail._events.children.some(a=>a.text?.includes('Real test event')));
rail._source.events=[];rail._source.emit('changed');assert(rail._events.children.some(a=>a.text==='No events'));
const source=rail._source;rail.close();assert(!rail._content.visible);assert.equal(stage.handlers.size,0);
rail.open();assert.equal(rail._source,source);rail.destroy();assert(source.destroyed);assert.equal(root.children.length,0);assert.equal(stage.handlers.size,0);
console.log('ELVORA_CALENDAR_RAIL_GATE_OK');
