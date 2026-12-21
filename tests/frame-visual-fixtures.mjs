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
console.log(JSON.stringify(fixtures));
