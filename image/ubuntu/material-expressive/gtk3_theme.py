"""GTK3-only Adwaita overlays for the Elvora palette service."""
import hashlib
import os
import tempfile
from pathlib import Path
from palette import build_palette, rgb

BASE = "Elvora-Material"
LEGACY = (BASE+"-A", BASE+"-B")
SLOTS = (BASE+"-v2-A", BASE+"-v2-B")


def render(result, dark_variant=False):
    mode = "dark" if dark_variant else result["mode"]
    colors = result["palettes"][mode]
    for value in colors.values():
        rgb(value)
    base = "gtk-dark.css" if mode == "dark" else "gtk.css"
    return f'@import url("resource:///org/gtk/libgtk/theme/Adwaita/{base}");\n' + """
@define-color theme_bg_color %(background)s;
@define-color theme_fg_color %(text)s;
@define-color theme_base_color %(surface)s;
@define-color theme_text_color %(text)s;
@define-color theme_selected_bg_color %(primary)s;
@define-color theme_selected_fg_color %(onPrimary)s;
window.background, dialog.background { background-color: %(background)s; color: %(text)s; }
headerbar { background-image: none; background-color: %(frame)s; color: %(text)s; }
.view, list, textview text { background-color: %(surface)s; color: %(text)s; }
.sidebar { background-color: %(frame)s; color: %(text)s; }
.sidebar row { border-radius: 12px; }
.sidebar row:selected, .view:selected, row:selected, selection {
  background-color: %(primary)s; color: %(onPrimary)s;
}
button, entry, spinbutton, combobox button { border-radius: 16px; }
button:not(.flat):not(.destructive-action):not(.suggested-action):not(:disabled) {
  background-image: none; background-color: %(surface)s; color: %(text)s;
  border-color: alpha(%(outline)s,0.5);
}
button:not(.destructive-action):not(:disabled):hover {
  background-image: none; background-color: %(secondary)s; color: %(onSecondary)s;
}
button.suggested-action:not(:disabled), button:checked:not(.destructive-action):not(:disabled),
switch:checked, scale highlight, progressbar progress {
  background-image: none; background-color: %(primary)s; color: %(onPrimary)s;
}
entry:not(:disabled) { background-color: %(surface)s; color: %(text)s; }
entry:focus { border-color: %(primary)s; }
.linked.horizontal > button { border-radius: 5px; }
.linked.horizontal > button:first-child { border-radius: 17px 5px 5px 17px; }
.linked.horizontal > button:last-child { border-radius: 5px 17px 17px 5px; }
.linked.horizontal > button:only-child { border-radius: 17px; }
popover.background, menu { border-radius: 16px; }
scale trough, scale highlight, progressbar trough, progressbar progress, switch, switch slider {
  border-radius: 20px;
}
actionbar button.image-button, .player-toolbar button, .osd button {
  border-radius: 20px; padding: 8px;
  transition: background-color 170ms ease-out, border-radius 170ms ease-out;
}
actionbar button.image-button:active, .player-toolbar button:active, .osd button:active {
  border-radius: 10px;
}
.osd scale highlight, actionbar scale highlight { background-color: %(primary)s; }
.elvora-disks headerbar, .elvora-monitor headerbar { padding: 4px 8px; }
.elvora-disks .sidebar row:selected, .elvora-monitor stackswitcher button:checked {
  border-radius: 18px; background-color: %(primary)s; color: %(onPrimary)s;
}
""" % colors


def managed(css):
    digest = hashlib.sha256(css.encode()).hexdigest()
    return f"/* Elvora v2 {digest} */\n" + css


def safe_slot(root, name):
    theme = Path(root)/name
    folder = theme/"gtk-3.0"
    if theme.is_symlink() or folder.is_symlink():
        return False
    for filename in ("gtk.css", "gtk-dark.css"):
        path = folder/filename
        if path.is_symlink():
            return False
        if path.exists():
            if not path.is_file():
                return False
            try:
                content = path.read_text()
            except (OSError, UnicodeError):
                return False
            if content != managed(content.partition("\n")[2]):
                return False
    return True


def write_theme(root, name, result):
    folder = Path(root)/name/"gtk-3.0"
    folder.mkdir(parents=True, exist_ok=True)
    for filename, dark in (("gtk-dark.css", True), ("gtk.css", False)):
        fd, tmp = tempfile.mkstemp(dir=folder)
        try:
            with os.fdopen(fd, "w") as stream:
                stream.write(managed(render(result, dark)))
            os.chmod(tmp, 0o644)
            os.replace(tmp, folder/filename)
        finally:
            Path(tmp).unlink(missing_ok=True)


def sync(interface, root, result):
    current = interface.get_string("gtk-theme")
    if current not in (BASE, "Sweet-Dark", *LEGACY, *SLOTS) or not interface.is_writable("gtk-theme"):
        return
    if current in SLOTS and not safe_slot(root, current):
        return
    if current in SLOTS:
        folder = Path(root)/current/"gtk-3.0"
        try:
            if (folder/"gtk.css").read_text() == managed(render(result)) and (folder/"gtk-dark.css").read_text() == managed(render(result, True)):
                return
        except (OSError, UnicodeError):
            pass
    # Switch after both files are complete so GTK reloads the provider.
    slot = SLOTS[1] if current == SLOTS[0] else SLOTS[0]
    if not safe_slot(root, slot):
        return
    write_theme(root, slot, result)
    if interface.get_string("gtk-theme") == current:
        interface.set_string("gtk-theme", slot)


if __name__ == "__main__":
    import sys
    write_theme(sys.argv[1], BASE, build_palette(None, "dark"))
