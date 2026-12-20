import assert from 'node:assert/strict';
import fs from 'node:fs';
const path = 'image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js';
const {geometry, selectApps, intersects, visibility, folderEntries, windowMenuEntries, thumbnailSize, reorderFavorites, dropTarget, iconScale, APPEARANCE, normalizeAppearance, themePalette, contrastRatio, blurAllowed, surfaceStyle, panelPalette, shouldInspectWindows, islandVisibility, chooseMonitor, dockBounds} = await import('data:text/javascript;base64,' +
    Buffer.from(fs.readFileSync(path)).toString('base64'));
assert.deepEqual(selectApps(['files','web'], ['web','editor','files'], 'editor', 4),
    {ids:['files','web','editor'], overflow:false});
assert.deepEqual(selectApps(['files','web','editor'], ['z','y'], 'z', 3),
    {ids:['files','z'], overflow:true});
assert.deepEqual(selectApps([], ['c','a','b'], null, 2), {ids:['a'],overflow:true});
assert.deepEqual(selectApps([], ['a','b'], 'b', 1), {ids:[],overflow:true});
assert.deepEqual(selectApps([], [], null, 3), {ids:[],overflow:false});
for (const width of [320,360,480,560,768,1024,1920,3840]) {
    const g = geometry(width);
    const total = (g.capacity + 4)*g.button + 3*(g.inset*2+2) + (g.capacity+1)*g.gap + 2*g.islandGap;
    assert(total <= width - 16, 'islands fit ' + width);
    assert(g.capacity >= 1);
}
const dock = {x:100,y:700,width:500,height:60};
assert(intersects(dock,{x:0,y:0,width:900,height:760}));
assert(!intersects(dock,{x:0,y:0,width:900,height:700}));
assert(!intersects(dock,{x:600,y:700,width:500,height:60}));
const state = {blocked:false,autoHide:true,overlap:true,edge:false,menuOpen:false,held:false,keyboardFocus:false};
assert.equal(visibility(state),false);
for (const update of [{edge:true},{menuOpen:true},{held:true},{keyboardFocus:true},{overlap:false},{autoHide:false}])
    assert.equal(visibility({...state,...update}),true);
assert.equal(visibility({...state,blocked:true,edge:true,menuOpen:true}),false);
const items = Array.from({length:10},(_,i)=>({name:String(i),display:String(i),modified:i,hidden:i===9}));
assert.deepEqual(folderEntries(items).map(x=>x.name), ['8','7','6','5','4','3']);
const windows = [
    {title:'Remote',workspace:1}, {title:'Minimized',workspace:0,minimized:true},
    {title:'Focused',workspace:0,focused:true}, {title:'Current',workspace:0},
    {title:'Sticky',workspace:2,sticky:true}, {title:'Other',workspace:2}
];
const selected = windowMenuEntries(windows, 0, 4);
assert.deepEqual(selected.visible.map(x => x.title), ['Focused','Current','Sticky','Minimized']);
assert.equal(selected.remaining, 2);
assert.deepEqual(windowMenuEntries([], 0), {visible:[], remaining:0});
assert.deepEqual(thumbnailSize(1920,1080), {width:100,height:56});
assert.deepEqual(thumbnailSize(600,1200), {width:29,height:58});
assert.equal(thumbnailSize(0,100), null);
assert.equal(thumbnailSize(Infinity,100), null);
const favorites = ['a','hidden','b','c'];
assert.deepEqual(reorderFavorites(favorites,'a','c',true), ['hidden','b','c','a']);
assert.deepEqual(reorderFavorites(favorites,'c','b',false), ['a','hidden','c','b']);
assert.deepEqual(reorderFavorites(favorites,'a','a',false), favorites);
assert.deepEqual(reorderFavorites(favorites,'x','a',false), favorites);
const slots = [{id:'a',center:20},{id:'b',center:70},{id:'c',center:120}];
assert.deepEqual(dropTarget(slots,'a',66), {id:'b',after:false});
assert.deepEqual(dropTarget(slots,'a',82), {id:'b',after:true});
assert.equal(dropTarget(slots,'a',25), null);
assert.equal(dropTarget([], 'a', 25), null);
const motion = {enabled:true,motion:true,hovered:true,pressed:false,dragging:false};
assert.equal(iconScale(motion),1.15);
assert.equal(iconScale({...motion,pressed:true}),0.92);
for (const state of [{enabled:false},{motion:false},{dragging:true},{hovered:false}])
    assert.equal(iconScale({...motion,...state}),1);
const schema = fs.readFileSync('image/ubuntu/extensions/elvora-launcher@nexora-tech26/schemas/org.gnome.shell.extensions.elvora-taskbar.gschema.xml','utf8');
for (const {key,min,max,default:value} of APPEARANCE) {
    const segment = schema.split('<key name="' + key + '" type="i">')[1]?.split('</key>')[0];
    assert(segment?.includes('<range min="' + min + '" max="' + max + '"/>'), key);
    assert(segment.includes('<default>' + value + '</default>'), key);
}
const maximum = Object.fromEntries(APPEARANCE.map(({key,max})=>[key,max]));
const minimum = Object.fromEntries(APPEARANCE.map(({key,min})=>[key,min]));
assert.equal(normalizeAppearance({'icon-size':999})['icon-size'],44);
assert.equal(normalizeAppearance({'opacity':-10}).opacity,35);
assert.equal(normalizeAppearance({'blur-strength':NaN})['blur-strength'],34);
for (const width of [240,320,480,560,768,1024,1920,3840]) {
    for (const config of [maximum,minimum,{}]) {
        const g = geometry(width,config);
        const total = (g.capacity + 4)*g.button + 3*(g.inset*2+2) + (g.capacity+1)*g.gap + 2*g.islandGap;
        assert(total <= width - 16, 'custom geometry fits ' + width);
        assert(g.radius <= (g.height-10)/2);
        assert(g.blurInset >= g.radius*(1-Math.SQRT1_2));
    }
}
assert.equal(geometry(1920,maximum).icon,44);
assert.equal(geometry(1920,maximum).islandGap,24);
assert.equal(geometry(1920,minimum).radius,8);
assert(surfaceStyle(geometry(1920),{'opacity':100},themePalette(null,null,true)).includes('rgba(25,30,42,1.00)'));
assert(surfaceStyle(geometry(1920),{'opacity':35},themePalette(null,null,false)).includes('rgba(245,248,255,0.35)'));
const displays = [{index:0,x:0,y:0,width:1920,height:1080},{index:1,x:-1280,y:80,width:1280,height:720}];
assert.equal(chooseMonitor(displays,displays[0],0),displays[0]);
assert.equal(chooseMonitor(displays,displays[0],2),displays[1]);
assert.equal(chooseMonitor([displays[0]],displays[0],2),displays[0]);
assert.equal(chooseMonitor([],null,2),null);
assert.deepEqual(dockBounds(displays[1],400,68,0),{x:-840,y:732,width:400,height:68});
assert.equal(dockBounds(displays[1],400,68,1).x,-1272);
assert.equal(dockBounds(displays[1],400,68,2).x,-408);
assert.deepEqual(islandVisibility({launcher:false,apps:false,folders:false}),{launcher:true,apps:false,folders:false});
for (const launcher of [false,true]) for (const apps of [false,true]) for (const folders of [false,true]) {
    const shown = islandVisibility({launcher,apps,folders});
    for (const width of [240,320,560,1920]) {
        const g = geometry(width, maximum, shown);
        const n = Number(shown.launcher)+Number(shown.apps)+Number(shown.folders);
        const total = (g.capacity+Number(shown.launcher)+3*Number(shown.folders))*g.button +
            n*(g.inset*2+2)+(Math.max(0,g.capacity-1)+2*Number(shown.folders))*g.gap+(n-1)*g.islandGap;
        assert(total <= width-16, 'visible islands fit');
        assert.equal(g.capacity===0,!shown.apps);
    }
}
console.log('ELVORA_TASKBAR_GATE_OK');

const palette = themePalette({red:42,green:61,blue:83,alpha:255}, {red:225,green:240,blue:253,alpha:255});
assert.deepEqual(palette, {sampled:true, background:[42,61,83], foreground:[225,240,253]});
assert(surfaceStyle(geometry(1920),{},palette).includes('rgba(42,61,83,0.88)'));
assert(surfaceStyle(geometry(1920),{},palette,false).includes('rgba(42,61,83,1.00)'));
assert(surfaceStyle(geometry(1920),{},palette,true,true).includes('rgba(42,61,83,1.00)'));
assert(surfaceStyle(geometry(1920),{},palette).includes('color: rgb(225,240,253)'));
assert.deepEqual(panelPalette(palette,true)['dark-bgcolor'], ['0.1647','0.2392','0.3255']);
assert.deepEqual(panelPalette(palette,false)['light-fgcolor'], ['0.8824','0.9412','0.9922']);
assert.deepEqual(panelPalette(themePalette(null,null),true), {});
assert.equal(themePalette({red:1,green:2,blue:3,alpha:0}, {red:255,green:255,blue:255,alpha:255}).sampled,false);
console.log('ELVORA_ADAPTIVE_THEME_GATE_OK');

assert.equal(shouldInspectWindows(state), true);
for (const update of [{autoHide:false},{edge:true},{menuOpen:true},{held:true},{keyboardFocus:true}])
    assert.equal(shouldInspectWindows({...state,...update}), false);
console.log('ELVORA_TASKBAR_INTERACTION_GATE_OK');

// Unreadable and stale opposite-mode samples must not propagate into OpenBar.
const rgb = (red, green, blue, alpha = 255) => ({red, green, blue, alpha});
assert.equal(contrastRatio([0,0,0], [255,255,255]), 21);
assert.equal(themePalette(rgb(60,60,60), rgb(65,65,65), true).sampled, false);
assert.equal(themePalette(rgb(245,245,245), rgb(30,30,30), true).sampled, false);
assert.equal(themePalette(rgb(15,15,15), rgb(240,240,240), false).sampled, false);
assert.equal(themePalette(rgb(245,245,245), rgb(30,30,30), false).sampled, true);
assert.deepEqual(themePalette(null, null, true, true).background, [0,0,0]);
assert.deepEqual(themePalette(null, null, false, true).foreground, [0,0,0]);
assert.equal(blurAllowed(true, 28, false), true);
assert.equal(blurAllowed(true, 28, true), false);
assert.equal(blurAllowed(true, 0, false), false);
assert.equal(blurAllowed(false, 28, false), false);

assert(surfaceStyle(geometry(1920),{},palette).includes('border: 1px solid rgba(225,240,253,0.14)'));
assert(surfaceStyle(geometry(1920),{},palette,true,true).includes('border: 1px solid rgb(225,240,253)'));

const shell = fs.readFileSync('image/ubuntu/extensions/elvora-launcher@nexora-tech26/extension.js','utf8');
assert(shell.includes('Clutter.AnimationMode.EASE_OUT_BACK'));
assert(shell.includes('menu.box.remove_all_transitions()'));
assert(shell.includes("'enable-animations'"));
