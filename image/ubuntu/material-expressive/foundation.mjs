// Part 88: toolkit-independent Elvora Material Expressive primitives.
// This module is deliberately free of GNOME, Node and display dependencies.
const freeze = value => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        for (const child of Object.values(value)) freeze(child);
        Object.freeze(value);
    }
    return value;
};
export const tokens = freeze({
    version: 1,
    geometry: {
        frame: { left: 64, top: 40, right: 12, bottom: 12, innerRadius: 24 },
        rightControls: { width: 40, size: 28, gap: 6, icon: 16 },
        panel: { radius: 28, join: 18, padding: 14 },
        button: { resting: 20, pressed: 10, selected: 14 },
        spacing: [4, 6, 8, 12, 16, 24, 32],
    },
    motion: {
        press: 180, shape: 300, panel: 400, color: 500, stagger: 40,
        damping: 7, angularFrequency: 12, reduced: 0,
    },
    palette: {
        dark: { background: '#17151D', surface: '#27232F', frame: '#211D29',
            primary: '#D6BDF7', onPrimary: '#342247', secondary: '#B9CFEB',
            onSecondary: '#20334B', tertiary: '#F3B9C9', onTertiary: '#4C2433',
            text: '#F0E9F7', muted: '#C8BBCF', outline: '#95869F' },
        light: { background: '#F9F4FC', surface: '#F0E9F6', frame: '#E8DFF0',
            primary: '#65458E', onPrimary: '#FFFFFF', secondary: '#405D83',
            onSecondary: '#FFFFFF', tertiary: '#88475E', onTertiary: '#FFFFFF',
            text: '#241C2C', muted: '#51465D', outline: '#746681' },
    },
    // Roles describe attachment ownership, not actual enabled panel actors.
    regions: {
        workspaces: { edge: 'left', anchor: 'start' },
        taskbar: { edge: 'left', anchor: 'center' },
        calendar: { edge: 'left', anchor: 'end' },
        controlCenter: { trigger: 'left-end', edge: 'bottom', anchor: 'end' },
        systemMenu: { edge: 'top', anchor: 'start' },
        globalMenu: { edge: 'top', anchor: 'start' },
        notch: { edge: 'top', anchor: 'center', trigger: 'hover' },
        start: { edge: 'bottom', anchor: 'center' },
        mediaDisplay: { edge: 'right', anchor: 'center', order: 0 },
        power: { edge: 'right', anchor: 'center', order: 1 },
    },
});
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
function finite(n, label) {
    if (!Number.isFinite(n)) throw new TypeError(label + ' must be finite');
    return n;
}
export function duration(role, reducedMotion = false) {
    if (!['press','shape','panel','color','stagger'].includes(role))
        throw new RangeError('Unknown motion role');
    return reducedMotion ? tokens.motion.reduced : tokens.motion[role];
}
// Sample a normalized damped spring at any refresh rate; exact endpoints.
// Geometry callers may clamp overshoot while opacity must always clamp it.
export function spring(progress, reducedMotion = false) {
    const t = clamp(finite(progress, 'progress'), 0, 1);
    if (reducedMotion || t === 1) return 1;
    if (t === 0) return 0;
    const {damping: d, angularFrequency: w} = tokens.motion;
    const response = x => 1 - Math.exp(-d*x) * (Math.cos(w*x) + d/w*Math.sin(w*x));
    return response(t)/response(1);
}
export function morphRadius(from, to, progress, reducedMotion = false) {
    if (finite(from,'from') < 0 || finite(to,'to') < 0) throw new RangeError('Negative radius');
    const t = clamp(spring(progress, reducedMotion),0,1);
    return from + (to-from)*t;
}
// Local path where x grows into the desktop and y follows the edge.
// Includes concave joins at both attachment ends; rotate/translate in renderer.
export function attachmentPath(depth, length, corner = tokens.geometry.panel.radius,
                               join = tokens.geometry.panel.join) {
    for (const n of [depth,length,corner,join]) {
        if (finite(n,'geometry') < 0) throw new RangeError('Negative geometry');
    }
    if (!depth || !length) return '';
    const r = Math.min(corner, depth/2, length/2);
    const j = Math.min(join, depth-r, length/2);
    return `M 0 ${-j} Q 0 0 ${j} 0 L ${depth-r} 0 Q ${depth} 0 ${depth} ${r} L ${depth} ${length-r} Q ${depth} ${length} ${depth-r} ${length} L ${j} ${length} Q 0 ${length} 0 ${length+j} Z`;
}
export function contrast(a,b) {
    const luminance = hex => {
        if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new TypeError('Expected RGB hex color');
        const rgb = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255)
            .map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
        return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
    };
    const [hi,lo] = [luminance(a),luminance(b)].sort((x,y)=>y-x);
    return (hi+.05)/(lo+.05);
}
export function shellStyles() {
    const {panel,button,rightControls} = tokens.geometry;
    // Geometry only for currently active calendar; existing extensions still
    // own colors. New component classes remain dormant until their actors land.
    return `/* Part 88: generated from Elvora Material Expressive */
.elvora-calendar { border-radius: ${panel.radius}px; padding: ${panel.padding}px; }
.elvora-expressive-panel { border-radius: ${panel.radius}px; padding: ${panel.padding}px; }
.elvora-expressive-button { border-radius: ${button.resting}px; }
.elvora-expressive-button:active { border-radius: ${button.pressed}px; }
.elvora-expressive-button:checked { border-radius: ${button.selected}px; }
.elvora-expressive-right-button { min-width: ${rightControls.size}px; min-height: ${rightControls.size}px; padding: 0; }
`;
}
