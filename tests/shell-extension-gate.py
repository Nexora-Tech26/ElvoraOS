#!/usr/bin/env python3
"""Check installed extension identities, GNOME compatibility and compiled defaults."""
import json
from pathlib import Path
from gi.repository import Gio

manifest = json.loads(Path("/usr/share/elvora/shell-extensions.json").read_text())
enabled = set(Gio.Settings.new("org.gnome.shell").get_strv("enabled-extensions"))
for item in manifest["extensions"]:
    if not (item["enabled_by_default"] or item.get("installed_by_default")):
        continue
    base = Path("/usr/share/gnome-shell/extensions") / item["uuid"]
    meta = json.loads((base / "metadata.json").read_text())
    assert meta["uuid"] == item["uuid"]
    assert meta["version"] == item["version"]
    assert str(manifest["gnome_major"]) in meta["shell-version"]
    assert (base / "extension.js").stat().st_size > 0
    if item.get("runtime_stylesheet"):
        assert (base / "stylesheets.js").stat().st_size > 0
    else:
        assert (base / "stylesheet.css").stat().st_size > 0
    assert (item["uuid"] in enabled) == item["enabled_by_default"]
base = "org.gnome.shell.extensions.blur-my-shell"
for child, expected in (("overview", True), ("appfolder", True), ("panel", False),
                        ("popup", True), ("applications", False), ("lockscreen", False)):
    assert Gio.Settings.new(base + "." + child).get_boolean("blur") == expected, child
assert Gio.Settings.new(base + ".popup").get_boolean("preserve-shell-theme")
assert Gio.Settings.new(base).get_boolean("power-saver")
assert Path("/usr/share/doc/elvora-blur-my-shell/COPYING").is_file()
openbar_dir = "/usr/share/gnome-shell/extensions/openbar@neuromorph/schemas"
source = Gio.SettingsSchemaSource.new_from_directory(openbar_dir, Gio.SettingsSchemaSource.get_default(), True)
schema = source.lookup("org.gnome.shell.extensions.openbar", False)
assert schema is not None
bar = Gio.Settings.new_full(schema, None, None)
assert bar.get_string("bartype") == "Trilands"
assert bar.get_string("position") == "Top"
assert bar.get_double("bradius") == 22.0
assert bar.get_double("isalpha") == 0.88
for key in ("menustyle", "apply-gtk", "apply-flatpak", "apply-all-shell", "neon"):
    assert not bar.get_boolean(key), key
assert Path("/usr/share/doc/elvora-openbar/COPYING").is_file()
assert Path("/usr/local/bin/elvora-reset-panel").is_file()
assert Path("/usr/share/doc/elvora-rounded-corners/COPYING").is_file()
print("ELVORA_SHELL_EXTENSION_GATE_OK")

