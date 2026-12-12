#!/usr/bin/python3
import sys
import json
import os
import datetime
import pathlib
import subprocess
import concurrent.futures
import gi
gi.require_version("Gtk", "4.0")
from gi.repository import Gtk, Gio, GLib, Gdk
import cairo
gi.require_foreign("cairo")

# Edge surfaces use Cairo polygons, supported by GTK 4.0+.
def edge_surface(child, cut=14):
    overlay = Gtk.Overlay()
    canvas = Gtk.DrawingArea()
    def draw(area, cr, width, height):
        c = min(cut, width / 2, height / 2)
        cr.move_to(0.5, 0.5)
        cr.line_to(width-c, 0.5)
        cr.line_to(width-0.5, c)
        cr.line_to(width-0.5, height-0.5)
        cr.line_to(c, height-0.5)
        cr.line_to(0.5, height-c)
        cr.close_path()
        cr.set_source_rgba(0.08, 0.13, 0.23, 0.91)
        cr.fill_preserve()
        cr.set_source_rgba(0.65, 0.76, 0.94, 0.35)
        cr.set_line_width(1)
        cr.stroke()
    canvas.set_draw_func(draw)
    canvas.set_can_target(False)
    overlay.set_child(canvas)
    overlay.add_overlay(child)
    overlay.set_measure_overlay(child, True)
    return overlay


CSS = """
popover > contents { background: transparent; box-shadow: none; border: none; padding: 0; }

.topbar { background: transparent; padding: 6px 20px; }
.topbar button { padding: 5px 10px; }
.dock { background: transparent; padding: 8px 18px; }
.dock button { padding: 10px; border-radius: 0; transition: background-color 150ms ease; }
.dock button:hover { background-color: #536b90; }
.launcher { padding: 16px; }
.launcher button { border-radius: 0; padding: 12px; }
.quick-settings { padding: 18px; }
.quick-settings button { border-radius: 0; }
.elvora-header { background: #22324b; padding: 4px 12px; }
.elvora-header button { border-radius: 0; padding: 5px; min-width: 24px; min-height: 24px; }
window { background: linear-gradient(145deg, #101d36, #36517d, #8399bd); color: #f2f5ff; }
.desktop { padding: 48px; }
.brand { font-size: 44px; font-weight: 700; }
.subtitle { font-size: 16px; color: #b7c8e3; }
.panel { background: transparent; border-radius: 0; padding: 24px; }
button { border-radius: 0; padding: 12px; }
"""
EDGE_CSS = "/* Elvora Edge: sharp 45-degree opposing corners. */\nbutton, entry, spinbutton, dropdown > button, menubutton > button, searchentry,\nheaderbar, .titlebar, frame > border, list, row, scale trough, scale highlight,\nswitch, switch slider, check, radio, progressbar trough, progressbar progress,\npopover > contents, dialog, window, .card {\n  border-radius: 0;\n}\nbutton, entry, dropdown > button, menubutton > button, searchentry {\n  background-color: transparent;\n  background-image: linear-gradient(45deg, transparent 4px, #293d59 4px), linear-gradient(225deg, transparent 4px, #293d59 4px);\n  background-size: 50% 100%, 50% 100%;\n  background-position: left center, right center;\n  background-repeat: no-repeat;\n  border-color: transparent;\n  box-shadow: none;\n  color: #f2f5ff;\n}\nbutton:hover, button:checked, button.suggested-action {\n  background-image: linear-gradient(45deg, transparent 4px, #456da7 4px), linear-gradient(225deg, transparent 4px, #456da7 4px);\n}\nbutton:active {\n  background-image: linear-gradient(45deg, transparent 4px, #34547e 4px), linear-gradient(225deg, transparent 4px, #34547e 4px);\n}\nbutton:disabled { opacity: 0.5; }\nbutton:focus-visible, entry:focus-within { outline: 2px solid #8ebaff; outline-offset: -3px; }\nheaderbar, .titlebar { background-color: #22324b; color: #f2f5ff; }\n"

class Shell(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="org.elvora.Shell")
    def do_activate(self):
        try:
            self.build_window()
        except Exception:
            import traceback
            traceback.print_exc()
            self.quit()
    def build_window(self):
        provider = Gtk.CssProvider()
        provider.load_from_data((CSS + EDGE_CSS).encode())
        Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
        window = Gtk.ApplicationWindow(application=self, title="Elvora Shell")
        window.set_default_size(1100, 700)
        header = Gtk.HeaderBar()
        header.add_css_class("elvora-header")
        header.set_show_title_buttons(False)
        header.set_title_widget(Gtk.Label(label="Elvora Shell"))
        for icon, tooltip, action in [
            ("window-minimize-symbolic", "Minimize", lambda *_: window.minimize()),
            ("window-maximize-symbolic", "Maximize or restore", lambda *_: window.unmaximize() if window.is_maximized() else window.maximize()),
            ("window-close-symbolic", "Close", lambda *_: window.close())
        ]:
            button = Gtk.Button(icon_name=icon)
            button.set_tooltip_text(tooltip)
            button.connect("clicked", action)
            header.pack_start(button)
        window.set_titlebar(header)
        self.spaces = [1, 2, 3, 4]
        self.active_space = 1
        self.next_space = 5
        self.notifications = []
        self.dnd = False
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=18)
        box.add_css_class("desktop")
        box.set_valign(Gtk.Align.CENTER)
        box.set_halign(Gtk.Align.CENTER)
        title = Gtk.Label(label="Elvora OS")
        title.add_css_class("brand")
        box.append(title)
        subtitle = Gtk.Label(label="Your space. Your workflow.")
        subtitle.add_css_class("subtitle")
        box.append(subtitle)
        self.space_label = Gtk.Label(label="Workspace 1")
        box.append(self.space_label)
        panel = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        panel.add_css_class("panel")
        panel.append(Gtk.Label(label="Developer Preview · Edge Design Hotfix"))
        for label, app in [("Files", "org.gnome.Nautilus.desktop"), ("Terminal", "org.gnome.Console.desktop")]:
            button = Gtk.Button(label=label)
            button.connect("clicked", self.launch, app, panel)
            panel.append(button)
        close = Gtk.Button(label="Exit preview")
        close.connect("clicked", lambda *_: window.close())
        panel.append(close)
        box.append(edge_surface(panel, 16))
        layout = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        top = edge_surface(self.topbar())
        top.set_margin_start(12)
        top.set_margin_end(12)
        top.set_margin_top(10)
        layout.append(top)
        box.set_vexpand(True)
        layout.append(box)
        dock = edge_surface(self.dock(panel))
        dock.set_halign(Gtk.Align.CENTER)
        dock.set_margin_bottom(16)
        layout.append(dock)
        window.set_child(layout)
        window.present()
        if os.environ.get('WAYLAND_DISPLAY') == 'elvora-live':
            window.fullscreen()
            GLib.timeout_add(1000, self.report_desktop_ready)
        if "--smoke-test" in sys.argv:
            GLib.timeout_add(800, self.finish_test)
    @staticmethod
    def desktop_info(app):
        try:
            return Gio.DesktopAppInfo.new(app)
        except TypeError:
            return None
    def dock(self, panel):
        dock = Gtk.Box(spacing=8)
        dock.set_halign(Gtk.Align.CENTER)
        dock.add_css_class("dock")
        self.pin_path = pathlib.Path(os.environ.get("XDG_CONFIG_HOME", str(pathlib.Path.home() / ".config"))) / "elvora" / "dock.json"
        defaults = ["org.gnome.Nautilus.desktop", "org.gnome.Console.desktop"]
        try:
            pins = json.loads(self.pin_path.read_text())
            self.pins = list(dict.fromkeys(x for x in pins if isinstance(x, str) and x.endswith(".desktop")))[:24] if isinstance(pins, list) else defaults
        except (OSError, ValueError):
            self.pins = defaults
        def rebuild():
            while dock.get_first_child():
                dock.remove(dock.get_first_child())
            for app in self.pins:
                info = self.desktop_info(app)
                if info is None:
                    continue
                button = Gtk.Button()
                icon = info.get_icon()
                image = Gtk.Image.new_from_gicon(icon) if icon else Gtk.Image.new_from_icon_name("application-x-executable")
                image.set_pixel_size(36)
                button.set_child(image)
                button.set_tooltip_text(info.get_display_name())
                button.connect("clicked", self.launch, app, panel)
                dock.append(button)
            launcher = Gtk.MenuButton(icon_name="view-app-grid-symbolic")
            launcher.set_tooltip_text("Applications")
            launcher.set_popover(self.launcher(panel))
            dock.prepend(launcher)
            menu = Gtk.MenuButton(icon_name="list-add-symbolic")
            menu.set_tooltip_text("Manage pinned applications")
            popover = Gtk.Popover()
            choices = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=4)
            scroll = Gtk.ScrolledWindow()
            scroll.set_min_content_width(260)
            scroll.set_min_content_height(240)
            scroll.set_child(choices)
            for info in sorted(Gio.AppInfo.get_all(), key=lambda a: a.get_display_name().casefold()):
                app = info.get_id()
                if not app or not app.endswith(".desktop") or not info.should_show():
                    continue
                check = Gtk.CheckButton(label=info.get_display_name())
                check.set_active(app in self.pins)
                check.connect("toggled", toggle, app)
                choices.append(check)
            popover.set_child(edge_surface(scroll))
            menu.set_popover(popover)
            dock.append(menu)
        def toggle(check, app):
            if check.get_active() and app not in self.pins:
                if len(self.pins) >= 24:
                    check.set_active(False)
                    return
                self.pins.append(app)
            elif not check.get_active() and app in self.pins:
                self.pins.remove(app)
            try:
                self.pin_path.parent.mkdir(parents=True, exist_ok=True)
                tmp = self.pin_path.with_suffix(".tmp")
                tmp.write_text(json.dumps(self.pins))
                tmp.replace(self.pin_path)
            except OSError as exc:
                panel.append(Gtk.Label(label=str(exc)))
            GLib.idle_add(lambda: (rebuild(), GLib.SOURCE_REMOVE)[1])
        self.rebuild_dock = rebuild
        rebuild()
        return dock
    def launcher(self, panel):
        popover = Gtk.Popover()
        layout = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        layout.add_css_class("launcher")
        search = Gtk.SearchEntry(placeholder_text="Search applications")
        layout.append(search)
        scroll = Gtk.ScrolledWindow()
        scroll.set_min_content_width(480)
        scroll.set_min_content_height(320)
        grid = Gtk.FlowBox()
        grid.set_selection_mode(Gtk.SelectionMode.NONE)
        grid.set_min_children_per_line(3)
        grid.set_max_children_per_line(5)
        grid.set_row_spacing(8)
        grid.set_column_spacing(8)
        scroll.set_child(grid)
        layout.append(scroll)
        empty = Gtk.Label(label="No matching applications")
        layout.append(empty)
        def refresh(*args):
            while grid.get_first_child():
                grid.remove(grid.get_first_child())
            query = search.get_text().casefold().strip()
            count = 0
            for info in sorted(Gio.AppInfo.get_all(), key=lambda a: a.get_display_name().casefold()):
                app = info.get_id()
                name = info.get_display_name()
                if not app or not info.should_show() or query not in (name + " " + app).casefold():
                    continue
                button = Gtk.Button()
                tile = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=6)
                icon = info.get_icon()
                image = Gtk.Image.new_from_gicon(icon) if icon else Gtk.Image.new_from_icon_name("application-x-executable")
                image.set_pixel_size(48)
                tile.append(image)
                label = Gtk.Label(label=name)
                label.set_max_width_chars(16)
                label.set_wrap(True)
                tile.append(label)
                button.set_child(tile)
                button.set_tooltip_text(name)
                button.connect("clicked", activate, app)
                grid.append(button)
                count += 1
            empty.set_visible(count == 0)
        def activate(button, app):
            self.launch(button, app, panel)
            popover.popdown()
        def first_result(entry):
            child = grid.get_first_child()
            if child:
                child.get_child().emit("clicked")
        search.connect("search-changed", refresh)
        search.connect("activate", first_result)
        popover.connect("show", lambda *_: (refresh(), search.grab_focus()))
        popover.set_child(edge_surface(layout))
        refresh()
        return popover
    def lock_session(self, button):
        # Delegate authentication and locking to the session manager.
        # Never simulate a secure lock using an ordinary GTK window.
        try:
            subprocess.Popen(["loginctl", "lock-session"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError as exc:
            dialog = Gtk.MessageDialog(transient_for=self.get_active_window(), modal=True,
                buttons=Gtk.ButtonsType.CLOSE, text="Unable to request session lock", secondary_text=str(exc))
            dialog.connect("response", lambda d, *_: d.destroy())
            dialog.present()
    def overview(self):
        popover = Gtk.Popover()
        layout = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        layout.add_css_class("launcher")
        layout.append(Gtk.Label(label="Workspaces · Preview"))
        grid = Gtk.FlowBox()
        grid.set_selection_mode(Gtk.SelectionMode.NONE)
        grid.set_max_children_per_line(4)
        layout.append(grid)
        def refresh():
            while grid.get_first_child():
                grid.remove(grid.get_first_child())
            for space in self.spaces:
                tile = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=4)
                button = Gtk.Button(label=f"Workspace {space}" + (" •" if space == self.active_space else ""))
                button.connect("clicked", select, space)
                tile.append(button)
                remove = Gtk.Button(label="Remove")
                remove.set_sensitive(len(self.spaces) > 1)
                remove.connect("clicked", delete, space)
                tile.append(remove)
                grid.append(tile)
        def select(button, space):
            self.active_space = space
            self.space_label.set_text(f"Workspace {space}")
            refresh()
        def delete(button, space):
            if len(self.spaces) <= 1:
                return
            self.spaces.remove(space)
            if self.active_space == space:
                self.active_space = self.spaces[0]
                self.space_label.set_text(f"Workspace {self.active_space}")
            refresh()
        def add(*args):
            if len(self.spaces) < 16:
                self.spaces.append(self.next_space)
                self.next_space += 1
                refresh()
        button = Gtk.Button(label="Add workspace")
        button.connect("clicked", add)
        layout.append(button)
        layout.append(Gtk.Label(label="Window previews require compositor integration"))
        popover.set_child(edge_surface(layout))
        refresh()
        return popover
    def topbar(self):
        bar = Gtk.CenterBox()
        bar.add_css_class("topbar")
        brand = Gtk.Label(label="Elvora")
        left = Gtk.Box(spacing=8)
        left.append(brand)
        overview = Gtk.MenuButton(label="Overview")
        overview.set_popover(self.overview())
        left.append(overview)
        lock = Gtk.Button(icon_name="system-lock-screen-symbolic")
        lock.set_tooltip_text("Lock session")
        lock.connect("clicked", self.lock_session)
        left.append(lock)
        bar.set_start_widget(left)
        self.clock = Gtk.Label()
        bar.set_center_widget(self.clock)
        status = Gtk.Box(spacing=8)
        self.indicators = Gtk.Label(label="Checking status…")
        status.append(self.indicators)
        for title, message in [("Control Center", "System status preview"), ("Notifications", "Notification service not connected")]:
            button = Gtk.MenuButton(label=title)
            popover = Gtk.Popover()
            content = Gtk.Label(label=message)
            content.set_margin_top(12)
            content.set_margin_bottom(12)
            content.set_margin_start(12)
            content.set_margin_end(12)
            popover.set_child(content)
            button.set_popover(self.control_center() if title == "Control Center" else self.notification_center())
            status.append(button)
        bar.set_end_widget(status)
        self.executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
        self.pending = None
        self.refresh_clock()
        self.refresh_status()
        GLib.timeout_add_seconds(1, self.refresh_clock)
        GLib.timeout_add_seconds(10, self.refresh_status)
        return bar
    def notification_center(self):
        popover = Gtk.Popover()
        layout = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=10)
        layout.add_css_class("quick-settings")
        layout.set_size_request(320, -1)
        layout.append(Gtk.Label(label="Notifications"))
        toggle = Gtk.CheckButton(label="Do Not Disturb")
        toggle.set_active(self.dnd)
        toggle.connect("toggled", lambda b: setattr(self, "dnd", b.get_active()))
        layout.append(toggle)
        entries = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=6)
        layout.append(entries)
        def refresh(*args):
            while entries.get_first_child():
                entries.remove(entries.get_first_child())
            if not self.notifications:
                entries.append(Gtk.Label(label="No notifications"))
            for message in reversed(self.notifications):
                row = Gtk.Box(spacing=8)
                label = Gtk.Label(label=message, xalign=0, wrap=True)
                label.set_hexpand(True)
                row.append(label)
                button = Gtk.Button(icon_name="window-close-symbolic")
                button.connect("clicked", lambda b, m=message: remove(m))
                row.append(button)
                entries.append(row)
        def remove(message):
            if message in self.notifications:
                self.notifications.remove(message)
            refresh()
        def clear(*args):
            self.notifications.clear()
            refresh()
        button = Gtk.Button(label="Clear all")
        button.connect("clicked", clear)
        layout.append(button)
        popover.connect("show", refresh)
        popover.set_child(edge_surface(layout))
        refresh()
        return popover
    def control_center(self):
        popover = Gtk.Popover()
        layout = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        layout.add_css_class("quick-settings")
        layout.set_size_request(340, -1)
        layout.append(Gtk.Label(label="Control Center"))
        feedback = Gtk.Label(label="Ready")
        feedback.set_wrap(True)
        def execute(args):
            try:
                result = subprocess.run(args, capture_output=True, text=True, timeout=8)
                return "Applied" if result.returncode == 0 else (result.stderr.strip() or "Setting unavailable")
            except (OSError, subprocess.SubprocessError) as exc:
                return str(exc)
        def complete(future, widget):
            feedback.set_text(future.result())
            widget.set_sensitive(True)
            self.refresh_status()
            return GLib.SOURCE_REMOVE
        def submit(widget, args):
            widget.set_sensitive(False)
            feedback.set_text("Applying…")
            future = self.executor.submit(execute, args)
            future.add_done_callback(lambda f: GLib.idle_add(complete, f, widget))
        for title, on, off in [
            ("Wi-Fi", ["nmcli","radio","wifi","on"], ["nmcli","radio","wifi","off"]),
            ("Bluetooth", ["bluetoothctl","power","on"], ["bluetoothctl","power","off"]),
            ("Audio", ["wpctl","set-mute","@DEFAULT_AUDIO_SINK@","0"], ["wpctl","set-mute","@DEFAULT_AUDIO_SINK@","1"])
        ]:
            row = Gtk.Box(spacing=8)
            label = Gtk.Label(label=title, xalign=0)
            label.set_hexpand(True)
            row.append(label)
            for name, args in [("On",on),("Off",off)]:
                button = Gtk.Button(label=name)
                button.connect("clicked", submit, args)
                row.append(button)
            layout.append(row)
        for title, command in [("Volume", ["wpctl","set-volume","@DEFAULT_AUDIO_SINK@"]), ("Brightness", ["brightnessctl","set"])]:
            layout.append(Gtk.Label(label=title, xalign=0))
            row = Gtk.Box(spacing=8)
            scale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, 0, 100, 1)
            scale.set_hexpand(True)
            scale.set_value(50)
            scale.set_draw_value(True)
            row.append(scale)
            button = Gtk.Button(label="Apply")
            button.connect("clicked", lambda b, c=command, v=scale: submit(b, c + [str(int(v.get_value())) + "%"]))
            row.append(button)
            layout.append(row)
        layout.append(Gtk.Label(label="Power profile", xalign=0))
        profiles = Gtk.Box(spacing=6)
        for title, profile in [("Saver","power-saver"),("Balanced","balanced"),("Performance","performance")]:
            button = Gtk.Button(label=title)
            button.connect("clicked", submit, ["powerprofilesctl","set",profile])
            profiles.append(button)
        layout.append(profiles)
        layout.append(feedback)
        popover.set_child(edge_surface(layout))
        return popover
    def refresh_clock(self):
        self.clock.set_text(datetime.datetime.now().strftime("%a, %d %b  %H:%M"))
        return GLib.SOURCE_CONTINUE
    @staticmethod
    def read_status():
        def command(*args):
            try:
                return subprocess.check_output(args, text=True, timeout=2, stderr=subprocess.DEVNULL).strip()
            except (OSError, subprocess.SubprocessError):
                return ""
        battery = []
        for p in pathlib.Path("/sys/class/power_supply").glob("*"):
            try:
                if (p / "type").read_text().strip() == "Battery":
                    battery.append(int((p / "capacity").read_text()))
            except (OSError, ValueError):
                pass
        wifi = command("nmcli", "-t", "radio", "wifi")
        bt = command("bluetoothctl", "show")
        volume = command("wpctl", "get-volume", "@DEFAULT_AUDIO_SINK@")
        return "  ·  ".join([
            "Wi-Fi " + (wifi or "unknown"),
            "BT " + ("on" if "Powered: yes" in bt else "off" if "Powered: no" in bt else "unknown"),
            "Battery " + (str(battery[0]) + "%" if battery else "—"),
            "Audio " + (volume.replace("Volume: ", "") if volume else "—")
        ])
    def refresh_status(self):
        if self.pending is None or self.pending.done():
            self.pending = self.executor.submit(self.read_status)
            self.pending.add_done_callback(lambda future: GLib.idle_add(self.apply_status, future))
        return GLib.SOURCE_CONTINUE
    def apply_status(self, future):
        try:
            self.indicators.set_text(future.result())
        except Exception:
            self.indicators.set_text("Status unavailable")
        return GLib.SOURCE_REMOVE
    def report_desktop_ready(self):
        if self.get_active_window() and self.get_active_window().get_mapped():
            print("ELVORA_DESKTOP_OK", flush=True)
            return GLib.SOURCE_REMOVE
        return GLib.SOURCE_CONTINUE
    def finish_test(self):
        window = self.get_active_window()
        if window is None or not window.get_mapped():
            print("Elvora smoke test: window not mapped", file=sys.stderr, flush=True)
            self.quit()
            return GLib.SOURCE_REMOVE
        print("ELVORA_SHELL_OK", flush=True)
        self.quit()
        return GLib.SOURCE_REMOVE
    def launch(self, button, app, panel):
        try:
            info = self.desktop_info(app)
            if info is None:
                raise RuntimeError("Application is not installed")
            info.launch([], None)
        except Exception as exc:
            panel.append(Gtk.Label(label=str(exc)))

if __name__ == "__main__":
    sys.exit(Shell().run([sys.argv[0]]))
