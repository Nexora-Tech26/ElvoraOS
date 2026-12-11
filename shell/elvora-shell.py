#!/usr/bin/python3
import sys
import gi
gi.require_version("Gtk", "4.0")
from gi.repository import Gtk, Gio, GLib, Gdk

CSS = """
window { background: #17243b; color: #f2f5ff; }
.desktop { padding: 48px; }
.brand { font-size: 44px; font-weight: 700; }
.subtitle { font-size: 16px; color: #b7c8e3; }
.panel { background: #263650; border-radius: 24px; padding: 24px; }
button { border-radius: 14px; padding: 12px; }
"""
class Shell(Gtk.Application):
    def __init__(self):
        super().__init__(application_id="org.elvora.Shell")
    def do_activate(self):
        provider = Gtk.CssProvider()
        provider.load_from_data(CSS.encode())
        Gtk.StyleContext.add_provider_for_display(Gdk.Display.get_default(), provider, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
        window = Gtk.ApplicationWindow(application=self, title="Elvora Shell")
        window.set_default_size(1100, 700)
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
        panel = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=12)
        panel.add_css_class("panel")
        panel.append(Gtk.Label(label="Developer Preview · Part 21"))
        for label, app in [("Files", "org.gnome.Nautilus.desktop"), ("Terminal", "org.gnome.Console.desktop")]:
            button = Gtk.Button(label=label)
            button.connect("clicked", self.launch, app, panel)
            panel.append(button)
        close = Gtk.Button(label="Exit preview")
        close.connect("clicked", lambda *_: window.close())
        panel.append(close)
        box.append(panel)
        window.set_child(box)
        window.present()
        if "--smoke-test" in sys.argv:
            GLib.timeout_add(800, self.finish_test)
    def finish_test(self):
        print("ELVORA_SHELL_OK", flush=True)
        self.quit()
        return GLib.SOURCE_REMOVE
    def launch(self, button, app, panel):
        try:
            info = Gio.DesktopAppInfo.new(app)
            if info is None:
                raise RuntimeError("Application is not installed")
            info.launch([], None)
        except Exception as exc:
            panel.append(Gtk.Label(label=str(exc)))

if __name__ == "__main__":
    Shell().run([sys.argv[0]])
