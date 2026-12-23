#!/usr/bin/env python3
"""Small, auditable privacy and positioning fixes for reviewed release 55."""
from pathlib import Path
import sys

stage = Path(sys.argv[1])
p = stage / "extension.js"
s = p.read_text()
# St.ClipboardType, not St.Clipboard, owns the CLIPBOARD/PRIMARY enum.
# Use the same selection enum as the get_text call for password MIME checks.
for name in ("CLIPBOARD", "PRIMARY"):
    old = f"_shouldAbortClipboardQuery(St.Clipboard.{name})"
    assert s.count(old) == 1, old
    s = s.replace(old, f"_shouldAbortClipboardQuery(St.ClipboardType.{name})")
# A read already in flight must not enter history after private mode is enabled.
for kind in ("CLIPBOARD", "PRIMARY"):
    old = f"Clipboard.get_text(St.ClipboardType.{kind}, (_, text) => {{\n      if (!this.settings) {{"
    assert s.count(old) == 1, old
    s = s.replace(old, old.replace("!this.settings", "!this.settings || PRIVATE_MODE"))
old = "Main.panel.addToStatusArea(this.indicatorName, this.clipboardIndicator, 1);"
assert s.count(old) == 1
s = s.replace(old, "this.clipboardIndicator._elvoraClipboardIndicator = true;\n    Main.panel.addToStatusArea(this.indicatorName, this.clipboardIndicator, -1, 'left');")
p.write_text(s)

p = stage / "store.js"
s = p.read_text()
old = "GLib.mkdir_with_parents(DATA_DIR, 0o775)"
assert s.count(old) == 1
s = s.replace(old, "GLib.mkdir_with_parents(DATA_DIR, 0o700)")
p.write_text(s)
