"""Native GTK4/libadwaita component foundation for Elvora integrations."""
import json
from pathlib import Path
import gi
gi.require_version("Gtk","4.0")
gi.require_version("Adw","1")
from gi.repository import Gtk, Adw, Gdk, GObject

class DesignContext(GObject.Object):
    __gsignals__ = {"palette-changed": (GObject.SignalFlags.RUN_FIRST, None, ())}
    def __init__(self):
        super().__init__()
        self.tokens=json.loads(Path("/usr/share/elvora/design/design.json").read_text())
        self.manager=Adw.StyleManager.get_default()
        self.provider=Gtk.CssProvider()
        self.display=Gdk.Display.get_default()
        if self.display is None:
            raise RuntimeError("GTK display required")
        Gtk.StyleContext.add_provider_for_display(self.display,self.provider,Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
        self.handler=self.manager.connect("notify::dark",self.refresh)
        self.refresh()
    def refresh(self,*args):
        mode="dark" if self.manager.get_dark() else "light"
        self.provider.load_from_path("/usr/share/elvora/design/"+mode+".css")
        self.emit("palette-changed")
    def close(self):
        self.manager.disconnect(self.handler)
        Gtk.StyleContext.remove_provider_for_display(self.display,self.provider)

class InsetFrame(Gtk.Box):
    __gtype_name__="ElvoraInsetFrame"
    def __init__(self,context):
        super().__init__(orientation=Gtk.Orientation.VERTICAL)
        self.add_css_class("elvora-inset-frame")
        spacing=context.tokens["geometry"]["spacing"]
        self.set_spacing(spacing)
        self.set_margin_top(spacing)
        self.set_margin_bottom(spacing)
        self.set_margin_start(spacing)
        self.set_margin_end(spacing)
        self.header=Adw.HeaderBar()
        self.content=Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        self.content.set_vexpand(True)
        self.append(self.header)
        self.append(self.content)
    def set_content(self,widget):
        child=self.content.get_first_child()
        if child is not None:
            self.content.remove(child)
        self.content.append(widget)
