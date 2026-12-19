#!/usr/bin/env python3
"""Check installed extension identities, GNOME compatibility and compiled defaults."""
import json
from pathlib import Path
from gi.repository import Gio

manifest = json.loads(Path("/usr/share/elvora/shell-extensions.json").read_text())
enabled = set(Gio.Settings.new("org.gnome.shell").get_strv("enabled-extensions"))
for item in manifest["extensions"]:
    if not item["enabled_by_default"]:
        continue
    base = Path("/usr/share/gnome-shell/extensions") / item["uuid"]
    meta = json.loads((base / "metadata.json").read_text())
    assert meta["uuid"] == item["uuid"]
    assert meta["version"] == item["version"]
    assert str(manifest["gnome_major"]) in meta["shell-version"]
    assert (base / "extension.js").stat().st_size > 0
    assert (base / "stylesheet.css").stat().st_size > 0
    assert item["uuid"] in enabled
base = "org.gnome.shell.extensions.blur-my-shell"
for child, expected in (("overview", True), ("appfolder", True), ("panel", True),
                        ("popup", True), ("applications", False), ("lockscreen", False)):
    assert Gio.Settings.new(base + "." + child).get_boolean("blur") == expected, child
assert Gio.Settings.new(base + ".popup").get_boolean("preserve-shell-theme")
assert Gio.Settings.new(base).get_boolean("power-saver")
assert Path("/usr/share/doc/elvora-blur-my-shell/COPYING").is_file()
print("ELVORA_SHELL_EXTENSION_GATE_OK")
