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
        rules.append('button.suggested-action { transition: background-color 170ms ease-out; }')
    return '\n'.join(rules)


def colors(path, dark):
    mode = 'dark' if dark else 'light'
    try:
        return validate_palette(json.loads(path.read_text())['palettes'][mode])
    except (ValueError, KeyError, TypeError, OSError):
        return build_palette(None, mode)['active']


def wheel_target(adj, origin, delta):
    step = max(24, min(96, adj.get_step_increment() or 48))
    end = max(adj.get_lower(), adj.get_upper() - adj.get_page_size())
    return min(end, max(adj.get_lower(), origin + delta * step))


def install_scroll(widget):
    from gi.repository import Gdk, Gtk
    if isinstance(widget, Gtk.ScrolledWindow):
        controller = Gtk.EventControllerScroll.new(Gtk.EventControllerScrollFlags.BOTH_AXES)
        controller.set_propagation_phase(Gtk.PropagationPhase.CAPTURE)
        tick = None
        target = None

        def stop(view):
            nonlocal tick, target
            if tick is not None:
                view.remove_tick_callback(tick)
            tick = target = None

        def scroll(ctrl, dx, dy):
            nonlocal tick, target
            view = ctrl.get_widget()
            adj = view.get_vadjustment()
            device = ctrl.get_current_event_device()
            # Preserve precision gestures, zoom shortcuts and horizontal scrolling.
            if (not dy or dx or ctrl.get_unit() != Gdk.ScrollUnit.WHEEL or
                    ctrl.get_current_event_state() & (Gdk.ModifierType.CONTROL_MASK |
                                                      Gdk.ModifierType.SHIFT_MASK) or
                    (device and device.get_source() == Gdk.InputSource.TOUCHPAD) or
                    not view.get_settings().props.gtk_enable_animations):
                stop(view)
                return False
            start = adj.get_value()
            end = wheel_target(adj, start if target is None else target, dy)
            stop(view)
            if end == start:
                return False
            target = end
            began = view.get_frame_clock().get_frame_time()
            previous = start

            def animate(area, clock):
                nonlocal tick, target, previous
                fraction = min(1, max(0, (clock.get_frame_time() - began) / 170000))
                if abs(adj.get_value() - previous) > 0.01:
                    tick = target = None
                    return False
                adj.set_value(start + (end - start) * (1 - (1 - fraction) ** 3))
                previous = adj.get_value()
                if fraction == 1:
                    tick = target = None
                    return False
                return True

            tick = view.add_tick_callback(animate)
            return True

        controller.connect('scroll', scroll)
        widget.connect('unmap', stop)
        widget.add_controller(controller)
    child = widget.get_first_child()
    while child:
        install_scroll(child)
        child = child.get_next_sibling()


def attach(window):
    from gi.repository import Adw, Gio, GLib, Gtk
    window.add_css_class("elvora-app")

    def mapped(view):
        view.disconnect(handler)
        install_scroll(view)

    handler = window.connect('map', mapped)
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
    probe = Gtk.ScrolledWindow()
    install_scroll(probe)
    assert Gtk.EventControllerScroll.get_unit
    errors = []
    provider.connect('parsing-error', lambda obj, section, err: errors.append(str(err)))
    for mode in ('light', 'dark'):
        provider.load_from_string(GEOMETRY.read_text() + render(build_palette(None, mode)['active'], True))
    if errors:
        raise SystemExit(errors)
    print('ELVORA_GTK4_THEME_OK')
