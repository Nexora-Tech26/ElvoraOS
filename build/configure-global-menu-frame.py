#!/usr/bin/env python3
"""Add a small reviewed model bridge to the pinned Orbit release."""
from pathlib import Path
import sys

stage = Path(sys.argv[1])

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Unexpected Orbit source: {old[:80]!r}")
    return text.replace(old, new, 1)

p = stage / "menuBarButton.js"
s = p.read_text()
s = replace_once(s, "this._itemsSource = null;", "this._itemsSource = null;\n\t\tthis._elvoraOnOpen = params.onOpen;")
s = replace_once(s, "\n\tsetLabel(text) {", """
\t// Elvora renders the same live provider menu without duplicating actions.
\telvoraMenuSnapshot() {
\t\tconst source = this._itemsSource;
\t\tconst items = typeof source === 'function' ? source() : source;
\t\treturn Array.isArray(items) ? {source, items, label: this._titleLabel.text} : null;
\t}

\telvoraRequestRefresh() {
\t\tthis._elvoraOnOpen?.(this);
\t}

\tsetLabel(text) {""")
p.write_text(s)

p = stage / "extension.js"
s = p.read_text()
# Never display a cached action path belonging to another window of the same app.
start = s.index("\t\tconst cached = this._cache.get(appId);")
end = s.index("\n\t\tthis._request++;", start)
s = s[:start] + """\t\tthis._closeAllMenus();
\t\tthis._native.clear();
\t\tif (this._shortcutMapping) {
\t\t\tthis._shortcuts.setMapping(this._shortcutMapping);
\t\t\tthis._fallback?.setNativeMenusPresent(true);
\t\t} else {
\t\t\tthis._showNothing();
\t\t}
""" + s[end:]
s = replace_once(s, "if (request !== undefined && request !== String(this._request))",
                 "if (request !== String(this._request))")
s = replace_once(s, "onDaemonAppeared: () => this.refresh(),",
                 "onDaemonAppeared: () => this.refresh(),\n\t\t\tonDaemonGone: () => { this._request++; this._showNothing(); },")
s = replace_once(s, "constructor({onMenuTree, onDaemonAppeared})",
                 "constructor({onMenuTree, onDaemonAppeared, onDaemonGone})")
s = replace_once(s, "this._onDaemonAppeared = onDaemonAppeared;",
                 "this._onDaemonAppeared = onDaemonAppeared;\n\t\tthis._onDaemonGone = onDaemonGone;")
s = replace_once(s, "if (this._proxy.g_name_owner)\n\t\t\t\tthis._onDaemonAppeared();",
                 "if (this._proxy.g_name_owner)\n\t\t\t\tthis._onDaemonAppeared();\n\t\t\telse {\n\t\t\t\tthis._treeRequest = undefined;\n\t\t\t\tthis._onDaemonGone();\n\t\t\t}")
p.write_text(s)
