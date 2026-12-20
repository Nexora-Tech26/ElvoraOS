// Pure taskbar geometry and application selection (no Shell dependencies).
export function geometry(monitorWidth) {
    const compact = monitorWidth < 560;
    const button = compact ? 36 : 44;
    const gap = compact ? 6 : 8;
    const inset = compact ? 4 : 6;
    const islandExtra = 2 * inset + 2;
    const height = button + islandExtra + 10;
    const fixedWidth = 4 * button + 3 * islandExtra + 4 * gap;
    const capacity = Math.max(1, Math.min(20,
        Math.floor((monitorWidth - 16 - fixedWidth + gap) / (button + gap))));
    return {button, gap, inset, height, capacity, compact};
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
