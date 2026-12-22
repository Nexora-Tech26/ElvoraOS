#!/usr/bin/env python3
"""Split reviewed Orbit 1.1.4 between native left and center panel boxes."""
from pathlib import Path
import sys

path = Path(sys.argv[1]) / "panelBar.js"
s = path.read_text()
assert s.count("Main.panel._leftBox") == 1
assert s.count("'left'") == 1
assert "export function addBarButton(role, btn, rank)" in s
# Fallback menu's first entry is the app-name button; leave it on the left
# after Kiwi and immediately before the workspace indicator where available.
# All actual menu commands stay in the native CENTER box.
start = s.index("function runStart()")
s = s[:start] + """function runStart() {
    const children = Main.panel._centerBox.get_children();
    const ours = children.findIndex(c => c.first_child?._globalMenuButton);
    return ours === -1 ? 0 : ours;
}

export function addBarButton(role, btn, rank) {
    // Explicit provider identity: Elvora can host the actual Orbit actor.
    btn._elvoraOrbitRole = role;
    if (btn._globalMenuAppName || role.endsWith('-fallback-0')) {
        const children = Main.panel._leftBox.get_children();
        const activities = Main.panel.statusArea.activities?.container;
        const at = activities ? children.indexOf(activities) : -1;
        Main.panel.addToStatusArea(role, btn, at >= 0 ? at : children.length, 'left');
    } else {
        Main.panel.addToStatusArea(role, btn, runStart() + Math.max(rank - 1, 0), 'center');
    }
}
"""
path.write_text(s)
