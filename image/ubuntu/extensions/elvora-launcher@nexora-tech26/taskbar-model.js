// Pure taskbar geometry and application selection (no Shell dependencies).
export const APPEARANCE = [
    {key: 'icon-size', min: 24, max: 44, default: 30, title: 'Icon size (px)', subtitle: 'Size of application icons.'},
    {key: 'icon-spacing', min: 4, max: 16, default: 8, title: 'Icon spacing (px)', subtitle: 'Space between buttons in each island.'},
    {key: 'island-spacing', min: 4, max: 24, default: 12, title: 'Island spacing (px)', subtitle: 'Space between the three floating islands.'},
    {key: 'corner-radius', min: 8, max: 36, default: 36, title: 'Corner radius (px)', subtitle: 'From soft squares to rounded capsules.'},
    {key: 'opacity', min: 35, max: 100, default: 88, title: 'Surface opacity (%)', subtitle: '100% is fully opaque.'},
    {key: 'blur-strength', min: 0, max: 60, default: 34, title: 'Blur strength', subtitle: '0 disables background blur.'},
];

export function normalizeAppearance(values = {}) {
    return Object.fromEntries(APPEARANCE.map(({key, min, max, default: fallback}) => {
        const value = Number.isFinite(values[key]) ? Math.round(values[key]) : fallback;
        return [key, Math.max(min, Math.min(max, value))];
    }));
}

export function islandVisibility(values = {}) {
    const launcher = values.launcher !== false;
    const apps = values.apps !== false;
    const folders = values.folders !== false;
    // Keep an entry point to preferences even if every island is disabled.
    return {launcher: launcher || (!apps && !folders), apps, folders};
}

export function chooseMonitor(monitors, primary, selection = 0) {
    const requested = selection > 0 ? monitors.find(m => m.index === selection - 1) : null;
    return requested ?? monitors.find(m => m.index === primary?.index) ?? monitors[0] ?? null;
}

export function dockBounds(monitor, width, height, alignment = 0) {
    const margin = Math.min(8, Math.max(0, (monitor.width - width) / 2));
    const free = monitor.width - width;
    const offset = alignment === 1 ? margin : alignment === 2 ? Math.max(margin, free - margin) : Math.max(0, free / 2);
    return {x: Math.round(monitor.x + offset), y: monitor.y + monitor.height - height, width, height};
}

export function geometry(monitorWidth, values = {}, islands = {}) {
    const shown = islandVisibility(islands);
    const settings = normalizeAppearance(values);
    const compact = monitorWidth < 560;
    let icon = compact ? Math.min(settings['icon-size'], 24) : settings['icon-size'];
    let gap = compact ? Math.min(settings['icon-spacing'], 6) : settings['icon-spacing'];
    let islandGap = compact ? Math.min(settings['island-spacing'], 6) : settings['island-spacing'];
    let inset = compact ? 4 : 6;
    const buttonPadding = compact ? 12 : 14;
    const sideButtons = Number(shown.launcher) + 3 * Number(shown.folders);
    const islandCount = Number(shown.launcher) + Number(shown.apps) + Number(shown.folders);
    const widthFor = count => (count + sideButtons) * (icon + buttonPadding) +
        islandCount * (2 * inset + 2) +
        (Math.max(0, count - 1) + 2 * Number(shown.folders)) * gap +
        (islandCount - 1) * islandGap;
    // Keep at least one central slot at narrow resolutions; requested
    // preferences remain unchanged for when a wider display is connected.
    while (widthFor(Number(shown.apps)) > monitorWidth - 16 && (icon > 16 || gap > 2 || islandGap > 2 || inset > 2)) {
        if (gap > 2) gap--;
        if (islandGap > 2) islandGap--;
        if (inset > 2) inset--;
        if (icon > 16) icon--;
    }
    const button = icon + buttonPadding;
    const height = button + 2 * inset + 2 + 10;
    let capacity = Number(shown.apps);
    while (shown.apps && capacity < 20 && widthFor(capacity + 1) <= monitorWidth - 16) capacity++;
    const radius = Math.min(settings['corner-radius'], Math.floor((height - 10) / 2));
    const buttonRadius = Math.max(4, Math.min(radius - 4, Math.floor(button / 2)));
    // A conservative inset places the rectangular native blur entirely
    // inside the rounded surface rather than showing square outer corners.
    const blurInset = Math.ceil(radius * (1 - Math.SQRT1_2)) + 1;
    return {button, icon, gap, islandGap, inset, height, capacity, compact, radius, buttonRadius, blurInset};
}

// WCAG relative luminance for opaque RGB colors. Reject transient or
// unreadable theme samples rather than publishing them to the top bar.
export function relativeLuminance(rgb) {
    const linear = rgb.map(value => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(a, b) {
    const values = [relativeLuminance(a), relativeLuminance(b)];
    return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}

export function themePalette(background, foreground, dark = true, highContrast = false) {
    const valid = color => color && ['red', 'green', 'blue', 'alpha'].every(
        key => Number.isInteger(color[key]) && color[key] >= 0 && color[key] <= 255) && color.alpha >= 128;
    const rgb = color => [color.red, color.green, color.blue];
    if (highContrast)
        return {sampled: false, background: dark ? [0, 0, 0] : [255, 255, 255],
            foreground: dark ? [255, 255, 255] : [0, 0, 0]};
    const sampled = valid(background) && valid(foreground) &&
        contrastRatio(rgb(background), rgb(foreground)) >= 4.5 &&
        (relativeLuminance(rgb(background)) < relativeLuminance(rgb(foreground))) === dark;
    return {sampled, background: sampled ? rgb(background) : dark ? [25, 30, 42] : [245, 248, 255],
        foreground: sampled ? rgb(foreground) : dark ? [238, 242, 255] : [32, 40, 58]};
}

export function blurAllowed(enabled, radius, highContrast) {
    return Boolean(enabled && Number.isFinite(radius) && radius > 0 && !highContrast);
}

export function surfaceStyle(layout, values = {}, palette = themePalette(null, null), blur = true, highContrast = false) {
    const settings = normalizeAppearance(values);
    const alpha = blur && !highContrast ? settings.opacity / 100 : 1;
    const outline = highContrast ? `rgb(${palette.foreground.join(',')})` : `rgba(${palette.foreground.join(',')},0.14)`;
    return `spacing: ${layout.gap}px; padding: ${layout.inset}px; border-radius: ${layout.radius}px; margin: 0; background-color: rgba(${palette.background.join(',')},${alpha.toFixed(2)}); color: rgb(${palette.foreground.join(',')}); border: 1px solid ${outline};`;
}

// OpenBar consumes normalized decimal strings, not RGB byte values.
export function panelPalette(palette, dark) {
    if (!palette.sampled) return {};
    const mode = dark ? 'dark' : 'light';
    const normalized = channels => channels.map(value => (value / 255).toFixed(4));
    const bg = normalized(palette.background), fg = normalized(palette.foreground);
    return {bgcolor: bg, iscolor: bg, fgcolor: fg,
        [mode + '-bgcolor']: bg, [mode + '-iscolor']: bg, [mode + '-fgcolor']: fg};
}

// Frame rail uses all slots for app icons; scroll changes the page.
export function selectPagedApps(favorites,running,focused,capacity,page=null){
    const all=[...new Set([...favorites,...[...running].sort()])];
    const slots=Math.max(1,capacity),pages=Math.max(1,Math.ceil(all.length/slots));
    const selected=Number.isInteger(page)?Math.max(0,Math.min(pages-1,page)):Math.max(0,Math.floor(all.indexOf(focused)/slots));
    const start=Math.min(selected*slots,Math.max(0,all.length-slots));
    return {ids:all.slice(start,start+slots),overflow:all.length>slots,page:selected,pages};
}
export function selectApps(favorites, running, focused, capacity) {
    const pinned = new Set(favorites);
    const all = [...new Set([...favorites, ...running.filter(id => !pinned.has(id)).sort()])];
    if (all.length <= capacity)
        return {ids: all, overflow: false};
    const ids = all.slice(0, Math.max(0, capacity - 1));
    if (ids.length && focused && all.includes(focused) && !ids.includes(focused))
        ids[ids.length - 1] = focused;
    return {ids, overflow: true};
}

export function intersects(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x &&
        a.y < b.y + b.height && a.y + a.height > b.y;
}

// Auto-hide cannot hide the dock while interaction holds it open. Avoid traversing
// every window on each visibility tick when overlap would not change the result.
export function shouldInspectWindows({autoHide, edge, menuOpen, held, keyboardFocus}) {
    return Boolean(autoHide && !edge && !menuOpen && !held && !keyboardFocus);
}

export function visibility({blocked, autoHide, overlap, edge, menuOpen, held, keyboardFocus}) {
    if (blocked) return false;
    return !autoHide || !overlap || edge || menuOpen || held || keyboardFocus;
}

export function folderEntries(entries) {
    return entries.filter(item => !item.hidden && item.name && item.name !== '.' && item.name !== '..')
        .sort((a, b) => b.modified - a.modified || a.display.localeCompare(b.display))
        .slice(0, 6);
}

// Focused and current-workspace windows first; preserve app MRU order in ties.
export function windowMenuEntries(entries, activeWorkspace, limit = 5) {
    const rank = entry => (entry.focused ? 0 : 1) * 4 +
        (entry.sticky || entry.workspace === activeWorkspace ? 0 : 2) +
        (entry.minimized ? 1 : 0);
    const sorted = [...entries].sort((a, b) => rank(a) - rank(b));
    return {visible: sorted.slice(0, limit), remaining: Math.max(0, sorted.length - limit)};
}

export function thumbnailSize(width, height, maxWidth = 100, maxHeight = 58) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0)
        return null;
    const scale = Math.min(maxWidth / width, maxHeight / height, 1);
    return {width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale))};
}

// A drag changes only the favorite's position; other IDs are preserved.
export function reorderFavorites(ids, source, target, after) {
    if (source === target || !ids.includes(source) || !ids.includes(target)) return [...ids];
    const next = ids.filter(id => id !== source);
    next.splice(next.indexOf(target) + (after ? 1 : 0), 0, source);
    return next;
}

export function dropTarget(slots, source, x) {
    if (!Number.isFinite(x) || !slots.length) return null;
    const ordered = [...slots].sort((a, b) => a.center - b.center);
    const closest = ordered.reduce((a, b) => Math.abs(a.center - x) <= Math.abs(b.center - x) ? a : b);
    if (closest.id === source) return null;
    return {id: closest.id, after: x >= closest.center};
}

export function iconScale({enabled, motion, hovered, pressed, dragging}) {
    if (!enabled || !motion || dragging) return 1;
    return pressed ? 0.92 : hovered ? 1.15 : 1;
}

// Part 98: fit the existing app/group/action provider in the left frame lane.
export function verticalGeometry(lane,values={},islands={}){
    if(!lane||lane.left<36)return null;
    const shown=islandVisibility(islands), settings=normalizeAppearance(values);
    const margin=Math.max(lane.radius,Math.min(80,Math.floor(lane.innerHeight/8)));
    const topMargin=Math.max(margin,(lane.workspaceReserved??0)+8);
    const bottomMargin=Math.max(margin,(lane.calendarReserved??0)+8,(lane.controlReserved??0)+8,(lane.notificationReserved??0)+8);
    const available=lane.innerHeight-topMargin-bottomMargin;
    const width=Math.min(52,lane.left-8);
    // Budget for the seven default pins before paging, keeping folder shortcuts.
    const count=7*Number(shown.apps)+Number(shown.launcher)+3*Number(shown.folders);
    const compact=shown.apps && available<count*(settings['icon-size']+16);
    const fit=Math.floor((available-2*Math.max(0,count-1))/Math.max(1,count));
    const button=Math.min(width-4,settings['icon-size']+10,compact?Math.max(30,fit):Infinity);
    const icon=Math.max(16,Math.min(settings['icon-size'],button-12));
    const gap=Math.min(compact?2:6,settings['icon-spacing']),islandGap=Math.min(compact?2:8,settings['island-spacing']);
    const side=Number(shown.launcher)+3*Number(shown.folders);
    const groups=Number(shown.launcher)+Number(shown.apps)+Number(shown.folders);
    const heightFor=n=>(side+n)*button+(2*Number(shown.folders)+Math.max(0,n-1))*gap+Math.max(0,groups-1)*islandGap;
    if(button<26||heightFor(Number(shown.apps))>available)return null;
    let capacity=Number(shown.apps);
    while(shown.apps&&capacity<20&&heightFor(capacity+1)<=available)capacity++;
    return {vertical:true,width,button,icon,gap,islandGap,inset:0,height:heightFor(capacity),
        capacity,buttonRadius:Math.min(18,Math.floor(button/2)),radius:18,blurInset:0,margin,bottomMargin,topMargin,available};
}
export function verticalBounds(lane,layout,height){
    const h=Math.min(height,layout.available);
    return {x:Math.round(lane.x+(lane.left-layout.width)/2),
        y:Math.round(lane.y+lane.top+Math.max(layout.topMargin,Math.min(lane.innerHeight-layout.bottomMargin-h,(lane.innerHeight-h)/2))),width:layout.width,height:h};
}

// Part 101: fit window previews in logical monitor coordinates, including
// negative monitor origins. A too-small desktop keeps the native app menu.
export function previewGeometry(monitor, anchor, vertical, count) {
    if (!monitor || !anchor || count < 1) return null;
    const margin=12, gap=8, width=Math.min(340, monitor.width-2*margin);
    const limit=Math.min(4, count, Math.floor((monitor.height-2*margin-78)/82));
    if(width<220 || limit<1)return null;
    const height=78+limit*82;
    const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
    const x=vertical?anchor.x+anchor.width+gap:anchor.x+(anchor.width-width)/2;
    const y=vertical?anchor.y+(anchor.height-height)/2:anchor.y-height-gap;
    return {x:Math.round(clamp(x,monitor.x+margin,monitor.x+monitor.width-margin-width)),
        y:Math.round(clamp(y,monitor.y+margin,monitor.y+monitor.height-margin-height)),
        width,height,limit};
}
export function favoriteStep(ids, shown, id, direction) {
    if(!ids.includes(id)||![-1,1].includes(direction))return [...ids];
    const visible=shown.filter(item=>ids.includes(item));
    const index=visible.indexOf(id);
    const target=index<0?null:visible[index+direction];
    return target?reorderFavorites(ids,id,target,direction>0):[...ids];
}
