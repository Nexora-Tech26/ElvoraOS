"""Live libadwaita tokens for Elvora applications."""
import json
from pathlib import Path
from .palette import build_palette
from .style import validate_palette

GEOMETRY = Path('/usr/share/elvora/material-expressive/gtk4.css')


def render(colors, motion):
    p = validate_palette(colors)
    roles = {'window': 'background', 'view': 'background', 'card': 'surface',
             'headerbar': 'frame', 'sidebar': 'frame', 'popover': 'surface',
             'dialog': 'surface', 'accent': 'primary'}
    rules = [':root {']
    for name, role in roles.items():
        fg = 'onPrimary' if name == 'accent' else 'text'
        rules.extend([f'  --{name}-bg-color: {p[role]};',
                      f'  --{name}-fg-color: {p[fg]};'])
    rules.append('}')
    rules.append('.navigation-sidebar > row:selected { background-color: var(--accent-bg-color); color: var(--accent-fg-color); }')
    if motion:
        rules.append('.navigation-sidebar > row, .linked > button { transition: border-radius 180ms ease, background-color 180ms ease; }')
    return '\n'.join(rules)


def colors(path, dark):
    mode = 'dark' if dark else 'light'
    try:
        return validate_palette(json.loads(path.read_text())['palettes'][mode])
    except (ValueError, KeyError, TypeError, OSError):
        return build_palette(None, mode)['active']


def attach(window):
    from gi.repository import Adw, Gio, GLib, Gtk
    app = window.get_application()
    if hasattr(app, '_elvora_theme'):
        return
    manager = Adw.StyleManager.get_default()
    settings = window.get_settings()
    provider = Gtk.CssProvider()
    path = Path(GLib.get_user_state_dir())/'elvora/material-expressive/palette.json'

    def refresh(*args):
        css = '' if manager.get_high_contrast() else GEOMETRY.read_text() + render(
            colors(path, manager.get_dark()), settings.props.gtk_enable_animations)
        provider.load_from_string(css)

    Gtk.StyleContext.add_provider_for_display(window.get_display(), provider,
                                             Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION + 1)
    manager.connect('notify::dark', refresh)
    manager.connect('notify::high-contrast', refresh)
    settings.connect('notify::gtk-enable-animations', refresh)
    monitor = None
    try:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        monitor = Gio.File.new_for_path(str(path)).monitor_file(Gio.FileMonitorFlags.NONE, None)
        monitor.connect('changed', refresh)
    except (OSError, GLib.Error):
        pass
    app._elvora_theme = provider, monitor
    refresh()


if __name__ == '__main__':
    import gi
    gi.require_version('Gtk', '4.0')
    gi.require_version('Adw', '1')
    from gi.repository import Adw, Gtk
    Adw.init()
    provider = Gtk.CssProvider()
    errors = []
    provider.connect('parsing-error', lambda obj, section, err: errors.append(str(err)))
    for mode in ('light', 'dark'):
        provider.load_from_string(GEOMETRY.read_text() + render(build_palette(None, mode)['active'], True))
    if errors:
        raise SystemExit(errors)
    print('ELVORA_GTK4_THEME_OK')
