import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {frameGeometry} from '../image/ubuntu/material-expressive/frame.mjs';
import {attachmentLayout,attachmentPoint,traceAttachment} from '../image/ubuntu/material-expressive/attachment.mjs';
import {parseColor} from '../image/ubuntu/material-expressive/motion.mjs';

function commands(layout,p) {
    const list=[];
    const cr=new Proxy({}, {get:(_,key)=>(...args)=>{list.push([key,...args]);}});
    const rendered=traceAttachment(cr,layout,p);
    return {rendered,list};
}
for(const [w,h] of [[1920,1080],[3840,2160],[640,480],[320,240],[160,120],[1080,1920]]){
    const frame=frameGeometry(w,h);
    for(const edge of ['left','right','top','bottom'])for(const anchor of ['start','center','end']){
        const l=attachmentLayout(frame,{edge,anchor,length:5000,depth:5000});
        assert(l);
        const b=l.bounds;
        assert(b.x>=0&&b.y>=0&&b.x+b.width<=w&&b.y+b.height<=h);
        assert.equal(commands(l,0).rendered,false);
        for(const p of [.001,.2,.5,.75,1,1.3]){
            const {rendered,list}=commands(l,p);assert(rendered);
            assert.equal(list.filter(x=>x[0]==='curveTo').length,4);
            for(const [, ...args] of list)for(let k=0;k<args.length;k+=2){
                const x=args[k],y=args[k+1];
                assert(Number.isFinite(x)&&Number.isFinite(y));
                assert(x>=b.x-1e-8&&x<=b.x+b.width+1e-8);
                assert(y>=b.y-1e-8&&y<=b.y+b.height+1e-8);
            }
            // Inverse mapping: tangent at first join is along frame,
            // tangent at last join is also along frame (no kink).
            const o=l.origin;
            const inv=(x,y)=>edge==='left'?[y-o.y,x-o.x]:edge==='right'?[y-o.y,o.x-x]:
                edge==='top'?[x-o.x,y-o.y]:[x-o.x,o.y-y];
            const points=list.filter(x=>x[0]==='curveTo');
            const a=points[0],z=points.at(-1);
            const first=inv(a[1],a[2]), lastControl=inv(z[3],z[4]), lastEnd=inv(z[5],z[6]);
            assert(Math.abs(first[1])<1e-8&&Math.abs(lastControl[1])<1e-8&&Math.abs(lastEnd[1])<1e-8);
        }
        assert.equal(commands(l,1).list[0][0],'moveTo');
        assert.equal(commands(l,1).list.at(-1)[0],'closePath');
        assert.deepEqual(attachmentPoint(l,0,0),[l.origin.x,l.origin.y]);
    }
}
const f=frameGeometry(1920,1080);
assert.equal(attachmentLayout(f,{edge:'invalid'}),null);
assert.equal(attachmentLayout(f,{edge:'left',depth:NaN}),null);
assert.equal(attachmentLayout(f,{edge:'left',length:0}),null);
assert.equal(attachmentLayout(f,{edge:'top',anchor:'invalid'}),null);

// Controller test: a reversible animation uses a single drawing surface,
// palette updates redraw it, and destroying the owner cancels motion.
class Area{
    constructor(props){Object.assign(this,props);this.destroyed=false;}
    set_position(x,y){this.x=x;this.y=y;}
    set_size(width,height){this.width=width;this.height=height;}
    connect(_signal,callback){this.repaint=callback;}
    show(){this.visible=true;}
    hide(){this.visible=false;}
    queue_repaint(){this.redraw=true;}
    destroy(){this.destroyed=true;}
}
class Motion{
    constructor(actor){this.actor=actor;this.active=false;}
    animate(from,to,apply,_role,complete){this.from=from;this.to=to;this.apply=apply;this.complete=complete;this.active=true;}
    retarget(to,apply,_role,complete){if(!this.active)return false;this.to=to;this.apply=apply;this.complete=complete;this.reversed=true;return true;}
    dispose(){this.disposed=true;this.active=false;}
}
const source=fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/attached-panel.js','utf8').replace(/^import .*;$/gm,'').replace('export class','class');
const AttachedPanel=vm.runInNewContext(source+'\nAttachedPanel',{St:{DrawingArea:Area},ActorMotion:Motion,parseColor,attachmentLayout,traceAttachment});
const root={children:[],add_child(actor){this.children.push(actor);}};
const opacity=[];
const panel=new AttachedPanel(root,f,'#211D29',undefined,(_p,a)=>opacity.push(a));
assert.equal(panel.show({edge:'left'}),true);
assert.equal(panel._area.reactive,false);
const a=panel._area,m=panel._motion;
m.apply(.53);assert.equal(panel._progress,.53);
for(const progress of [.88,.91,.94,.93,1,.99])m.apply(progress);
assert.deepEqual(opacity,[0,0,40,127,127,255,255]);
panel.close();assert(m.reversed);assert.equal(m.to,0);
m.apply(.31);panel.show({edge:'left'});assert.equal(panel._area,a);assert.equal(m.to,1);
m.apply(1);panel.close();m.apply(0);m.complete();assert.equal(a.visible,false);panel.show({edge:'left'});assert.equal(a.visible,true);m.apply(1);panel.setColor('#E8DFF0');assert(a.redraw);
panel.show({edge:'right'});assert(a.destroyed&&m.disposed);
const second=panel._area,secondMotion=panel._motion;panel.destroy();
assert(second.destroyed&&secondMotion.disposed);assert.equal(panel._root,null);
console.log('ELVORA_ATTACHMENT_GATE_OK');
