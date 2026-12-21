// Part 92: canonical component contract shared by Shell and GTK adapters.
import {tokens,contrast} from './foundation.mjs';
import {shapes,stateShapes,POINTS,contour} from './shapes.mjs';
import {springState} from './motion.mjs';
const descriptors=Object.freeze({
    textButton:Object.freeze({minimum:[112,48],role:'primary',toggle:false}),
    iconButton:Object.freeze({minimum:[48,48],role:'secondary',toggle:false}),
    widget:Object.freeze({minimum:[112,64],role:'tertiary',toggle:true}),
});
export function componentContract(){
    return {version:1,tokens,shapes,stateShapes,points:POINTS,components:descriptors,
        foreground:{primary:'onPrimary',secondary:'onSecondary',tertiary:'onTertiary',surface:'text'}};
}
export function selectState({disabled=false,pressed=false,selected=false,hover=false}={}){
    return disabled?'disabled':pressed?'pressed':selected?'selected':hover?'hover':'rest';
}
export function componentColors(palette,component,state){
    if(!Object.hasOwn(descriptors,component))throw new RangeError('Unknown component');
    if(!Object.hasOwn(stateShapes[component],state))throw new RangeError('Unknown state');
    const role=state==='disabled'?'surface':descriptors[component].role;
    const foreground=componentContract().foreground[role];
    for(const name of [role,foreground])if(typeof palette[name]!=='string'||!/^#[0-9a-f]{6}$/i.test(palette[name])||palette[name].length!==7)
        throw new TypeError('Invalid semantic color: '+name);
    if(contrast(palette[role],palette[foreground])<4.5)throw new RangeError('Component palette contrast below 4.5:1');
    return {background:palette[role],foreground:palette[foreground]};
}
export function parityFixtures(){
    return {
        shapes:Object.keys(shapes).flatMap(name=>[[64,64],[112,48],[240,36]].map(([w,h])=>({name,w,h,points:contour(name,w,h)}))),
        motion:[0,40,90,150,240,290,300].map(t=>({t,value:springState(0,1,0,t,tokens.motion.shape,true).value})),
    };
}
