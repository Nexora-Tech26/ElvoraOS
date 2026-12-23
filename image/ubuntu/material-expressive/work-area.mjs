// Part 95: native rectangular work area inside Elvora's rounded aperture.
import {frameGeometry} from './frame.mjs';
import {startLayout} from './start-layout.mjs';
import {mediaLayout} from './media-layout.mjs';

export function workAreaPlan(monitor,geometry=monitor&&frameGeometry(monitor.width,monitor.height)) {
    if(!monitor||!geometry||!Number.isInteger(monitor.x)||!Number.isInteger(monitor.y)||
        geometry.width!==monitor.width||geometry.height!==monitor.height)return null;
    const {x,y,width,height}=monitor;
    const i=geometry.inner;
    // A window rectangle whose corners would intersect the curved frame
    // needs a small symmetric inset. At 45 degrees this is r*(1-1/sqrt(2)).
    const safe=Math.ceil(geometry.radius*(1-Math.SQRT1_2));
    const left=i.x+safe+6,top=i.y+safe;
    const rightSafe=Math.max(safe,mediaLayout(geometry)?.panel.restDepth??0);
    const bottomSafe=Math.max(safe,startLayout(geometry)?.panel.restDepth??0);
    const right=width-i.x-i.width+rightSafe+6,bottom=height-i.y-i.height+bottomSafe;
    const area={x:x+left,y:y+top,width:width-left-right,height:height-top-bottom};
    if(area.width<1||area.height<1)return null;
    // All actors span the full corresponding edge. GNOME Shell uses that
    // to classify the strut side unambiguously, including on narrow displays.
    const struts=[
        {edge:'top',x,y,width,height:top},
        {edge:'bottom',x,y:y+height-bottom,width,height:bottom},
        {edge:'left',x,y,width:left,height},
        {edge:'right',x:x+width-right,y,width:right,height},
    ];
    return Object.freeze({area:Object.freeze(area),safe,rightSafe,bottomSafe,struts:Object.freeze(struts.map(Object.freeze))});
}
