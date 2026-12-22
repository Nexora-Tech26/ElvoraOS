#!/usr/bin/env python3
"""Check installed extension identities, GNOME compatibility and compiled defaults."""
import json
import re
from pathlib import Path
import sys


def check_panel_css(css):
    # Only the custom native button's transparent backing may set a background.
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    # Allow exactly the two Elvora-owned frame roots as optional theme scopes.
    # Do not allow arbitrary ancestor selectors or native Shell actors.
    owned = re.compile(
        r"(?:#elvora-frame-(?:dark|light)[ \t]+)?"
        r"\.elvora-(?:control|notification|media|power|start|system-menu|global-menu|notch)"
        r"-[\w-]+(?:[:.][\w-]+)*"
    )
    for rule in re.finditer(r"([^{}]+)\{([^{}]*)\}", css):
        selectors = [t.strip() for t in rule.group(1).strip().split(",")]
        declarations = rule.group(2)
        if selectors == [".elvora-shared-button"]:
            declarations = re.sub(r"(?<![\w-])background-color\s*:\s*transparent\s*(?:;|$)", "", declarations)
        if re.search(r"background-color\s*:", declarations):
            assert all(owned.fullmatch(t) for t in selectors), selectors



def check_panel_css_contract():
    check_panel_css("""
        .elvora-shared-button { background-color: transparent; }
        .elvora-start-search,
        #elvora-frame-dark .elvora-control-tile:checked,
        #elvora-frame-light .elvora-notification-card { background-color: #fff; }
    """)
    for selector in ("#panel", "#panel .elvora-control-tile",
                     "#elvora-frame-dark .panel-button",
                     "#elvora-frame-other .elvora-control-tile",
                     "#elvora-frame-light .elvora-start-search, #dash",
                     ".elvora-shared-button"):
        try:
            check_panel_css(f"{selector} {{ background-color: #fff; }}")
        except AssertionError:
            continue
        raise AssertionError(f"Unexpected background selector accepted: {selector}")


if len(sys.argv) == 3 and sys.argv[1] == "--check-panel-css":
    check_panel_css_contract()
    check_panel_css(Path(sys.argv[2]).read_text())
    print("ELVORA_PANEL_CSS_CONTRACT_OK")
    sys.exit(0)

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
taskbar_dir = Path("/usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26")
assert (taskbar_dir / "taskbar-model.js").is_file()
assert (taskbar_dir / "window-previews.js").is_file()
assert (taskbar_dir / "prefs.js").is_file()
taskbar_source = Gio.SettingsSchemaSource.new_from_directory(str(taskbar_dir / "schemas"), Gio.SettingsSchemaSource.get_default(), True)
taskbar_schema = taskbar_source.lookup("org.gnome.shell.extensions.elvora-taskbar", False)
assert taskbar_schema is not None
taskbar_settings = Gio.Settings.new_full(taskbar_schema, None, None)
assert taskbar_settings.get_boolean("auto-hide")
assert taskbar_settings.get_boolean("blur")
assert taskbar_settings.get_boolean("animations")
assert taskbar_settings.get_boolean("hover-zoom")
assert taskbar_settings.get_strv("focus-taskbar") == ["<Super><Alt>d"]
assert taskbar_settings.get_int("monitor") == 0
assert taskbar_settings.get_int("alignment") == 0
for key in ("show-launcher", "show-apps", "show-folders"):
    assert taskbar_settings.get_boolean(key), key
for key, value in (("icon-size", 30), ("icon-spacing", 8), ("island-spacing", 12),
                   ("corner-radius", 36), ("opacity", 88), ("blur-strength", 34)):
    assert taskbar_settings.get_int(key) == value, key
assert "org.gnome.Nautilus.desktop" in Gio.Settings.new("org.gnome.shell").get_strv("favorite-apps")
assert "dash-to-dock@micxgx.gmail.com" not in enabled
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
assert bar.get_double("bradius") == 28.0
assert bar.get_double("isalpha") == 0.88
for key in ("menustyle", "apply-gtk", "apply-flatpak", "apply-all-shell", "neon"):
    assert not bar.get_boolean(key), key
assert Path("/usr/share/doc/elvora-openbar/COPYING").is_file()
assert Path("/usr/local/bin/elvora-reset-panel").is_file()
assert Path("/usr/share/doc/elvora-rounded-corners/COPYING").is_file()
kiwi_dir = Path("/usr/share/gnome-shell/extensions/kiwimenu@kemma")
kiwi_source = Gio.SettingsSchemaSource.new_from_directory(str(kiwi_dir / "schemas"), Gio.SettingsSchemaSource.get_default(), True)
kiwi_schema = kiwi_source.lookup("org.gnome.shell.extensions.kiwimenu", False)
assert kiwi_schema is not None
kiwi = Gio.Settings.new_full(kiwi_schema, None, None)
icons = json.loads((kiwi_dir / "src/icons.json").read_text())
assert kiwi.get_int("icon") == 19
assert icons[19]["title"] == "Elvora"
assert (kiwi_dir / icons[19]["path"].lstrip("/")).is_file()
assert kiwi.get_boolean("activity-menu-visibility")
assert kiwi.get_string("app-store-command") == "gnome-software"
assert kiwi.get_boolean("custom-menu-enabled")
assert kiwi.get_string("custom-menu-command") == "extension-manager"
for key in ("hide-lock-button", "hide-power-button", "hide-settings-button", "macos-accelerators"):
    assert not kiwi.get_boolean(key), key
layout = json.loads((kiwi_dir / "src/menulayout.json").read_text())
assert any(item.get("title") == "About ElvoraOS" for item in layout)
assert Path("/usr/share/doc/elvora-kiwi-menu/COPYING").is_file()
assert Path("/usr/bin/extension-manager").is_file()
orbit_dir = Path("/usr/share/gnome-shell/extensions/global-menu@unmade.space")
orbit_source = Gio.SettingsSchemaSource.new_from_directory(str(orbit_dir / "schemas"), Gio.SettingsSchemaSource.get_default(), True)
orbit_schema = orbit_source.lookup("org.gnome.shell.extensions.global-menu", False)
assert orbit_schema is not None
orbit = Gio.Settings.new_full(orbit_schema, None, None)
assert orbit.get_boolean("enable-fallback-menu")
assert orbit.get_boolean("shortcut-menus-enabled")
assert not orbit.get_boolean("hide-workspace-indicator")
assert not orbit.get_boolean("blur-popups")
assert orbit.get_int("popup-corner-radius") == 22
assert "Main.panel._centerBox" in (orbit_dir / "panelBar.js").read_text()
assert "Main.panel._leftBox" in (orbit_dir / "panelBar.js").read_text()
assert "btn._globalMenuAppName" in (orbit_dir / "panelBar.js").read_text()
assert "elvoraMenuSnapshot()" in (orbit_dir / "menuBarButton.js").read_text()
assert "request !== String(this._request)" in (orbit_dir / "extension.js").read_text()
assert Path("/usr/bin/global-menu").is_file()
assert Path("/usr/share/doc/elvora-global-menu/COPYING").is_file()
clip_dir = Path("/usr/share/gnome-shell/extensions/clipboard-history@alexsaveau.dev")
clip_source = Gio.SettingsSchemaSource.new_from_directory(str(clip_dir / "schemas"), Gio.SettingsSchemaSource.get_default(), True)
clip_schema = clip_source.lookup("org.gnome.shell.extensions.clipboard-history", False)
assert clip_schema is not None
clip = Gio.Settings.new_full(clip_schema, None, None)
assert clip.get_int("history-size") == 100
assert clip.get_int("cache-size") == 16
assert clip.get_int("display-mode") == 0
for key in ("cache-only-favorites", "ignore-password-mimes", "confirm-clear", "enable-typeahead-search"):
    assert clip.get_boolean(key), key
for key in ("process-primary-selection", "notify-on-copy", "paste-on-selection", "private-mode"):
    assert not clip.get_boolean(key), key
assert clip.get_strv("toggle-menu") == ["<Super><Shift>V"]
assert clip.get_strv("toggle-private-mode") == ["<Super><Shift>P"]
js = (clip_dir / "extension.js").read_text()
assert "elvoraNotchSnapshot()" in js and "elvoraNotchSelect(token)" in js
assert "_shouldAbortClipboardQuery(St.ClipboardType.CLIPBOARD)" in js
assert "_shouldAbortClipboardQuery(St.ClipboardType.PRIMARY)" in js
assert js.count("!this.settings || PRIVATE_MODE") >= 2
assert "this.clipboardIndicator, -1, 'left'" in js
assert "mkdir_with_parents(DATA_DIR, 0o700)" in (clip_dir / "store.js").read_text()
assert Path("/usr/share/doc/elvora-clipboard-history/COPYING").is_file()
assert Path("/usr/share/doc/elvora-clipboard-history/PRIVACY").is_file()
notification_dir = Path("/usr/share/gnome-shell/extensions/elvora-notifications@nexora-tech26")
assert (notification_dir / "layout.js").is_file()
notification_js = (notification_dir / "extension.js").read_text()
assert "date?._messageList" in notification_js
assert "safe(() => restore(record))" in notification_js and "_syncSession()" in notification_js
assert "org.gnome.desktop.notifications" in notification_js
assert "elvora-quick-settings" in (notification_dir / "stylesheet.css").read_text()
assert Gio.Settings.new("org.gnome.desktop.interface").get_boolean("show-battery-percentage")
material_dir = Path("/usr/share/gnome-shell/extensions/meowterialyou@supsugam.github.com")
material_source = Gio.SettingsSchemaSource.new_from_directory(str(material_dir / "schemas"), Gio.SettingsSchemaSource.get_default(), True)
material = Gio.Settings.new_full(material_source.lookup("org.gnome.shell.extensions.meowterialyou", False), None, None)
for key in ("gtk3-enabled", "gtk4-enabled", "shell-theme-enabled"):
    assert material.get_boolean(key), key
for key in ("themed-icons-enabled", "themed-cursors-enabled", "show-indicator"):
    assert not material.get_boolean(key), key
assert material.get_string("base-icon-theme") == "Hatter"
assert not Path("/etc/xdg/autostart/elvora-material-autostart.desktop").exists()
js = (taskbar_dir / "extension.js").read_text()
assert "dash.hide()" in js and "dash.show()" in js and "_releaseNativeDash()" in js
assert "if (overview)" in js and "this._setVisible(true, true)" in js
assert "get_background_color()" in js and "panelPalette(" in js
panel_css = Path("/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/stylesheet.css").read_text()
frame_dir = Path("/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26")
for module in ("frame.mjs", "frame-renderer.js", "attachment.mjs", "attached-panel.js", "work-area.mjs", "work-area-reservation.js", "monitor-layout.mjs", "frame-state.mjs", "workspaces.mjs", "workspace-rail.js", "calendar-layout.mjs", "calendar-rail.js", "native-clock-lease.js", "control-layout.mjs", "control-center.js", "control-backend.js", "notification-layout.mjs", "notification-center.js", "media-layout.mjs", "media-backend.js", "media-panel.js", "power-layout.mjs", "power-backend.js", "power-panel.js", "start-layout.mjs", "start-panel.js", "start-backend.js", "super-lease.js", "system-menu-layout.mjs", "system-menu.js", "global-menu-layout.mjs", "global-menu.js", "notch-layout.mjs", "dynamic-notch.js", "notch-timer.js"):
    assert (frame_dir / module).stat().st_size > 0, module
assert "elvora-frame-preview" in panel_css
assert "elvora-shell-overview" in panel_css and "elvora-calendar" in panel_css
check_panel_css(panel_css)
assert "shouldInspectWindows(" in js
print("ELVORA_SHELL_EXTENSION_GATE_OK")

