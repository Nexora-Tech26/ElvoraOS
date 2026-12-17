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
    def __init__(self,context,title=""):
        super().__init__(orientation=Gtk.Orientation.VERTICAL)
        self.add_css_class("elvora-inset-frame")
        self.context=context
        spacing=context.tokens["geometry"]["spacing"]
        self.set_spacing(spacing)
        self.header=Adw.HeaderBar()
        self.header.add_css_class("flat")
        self.header.set_decoration_layout(":minimize,close")
        self.title_widget=Adw.WindowTitle(title=title)
        self.header.set_title_widget(self.title_widget)
        self.content=Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        self.content.add_css_class("elvora-inset")
        self.content.set_vexpand(True)
        self.content.set_hexpand(True)
        self.content.set_margin_bottom(spacing)
        self.content.set_margin_start(spacing)
        self.content.set_margin_end(spacing)
        self.append(self.header)
        self.append(self.content)
    def set_title(self,title):
        self.title_widget.set_title(title)
    def set_content(self,widget):
        if widget is not None and not isinstance(widget,Gtk.Widget):
            raise TypeError("Expected Gtk.Widget or None")
        child=self.content.get_first_child()
        if child is widget:
            return
        if widget is not None and widget.get_parent() is not None:
            raise ValueError("Content already has a parent")
        while child is not None:
            self.content.remove(child)
            child=self.content.get_first_child()
        if widget is not None:
            self.content.append(widget)

class InsetWindow(Adw.ApplicationWindow):
    __gtype_name__="ElvoraInsetWindow"
    def __init__(self,application,context,title=""):
        super().__init__(application=application,title=title)
        self.frame=InsetFrame(context,title)
        self.set_content(self.frame)
        self.connect("notify::title",lambda window,prop: self.frame.set_title(window.get_title() or ""))


class InsetSidebar(Adw.OverlaySplitView):
    """Responsive navigation container with native overlay transitions."""
    __gtype_name__ = "ElvoraInsetSidebar"

    def __init__(self):
        super().__init__()
        self.set_min_sidebar_width(200)
        self.set_max_sidebar_width(320)
        self.set_sidebar_width_fraction(0.28)
        self.navigation = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=8)
        self.navigation.add_css_class("elvora-inset")
        self.navigation.set_margin_end(8)
        self.navigation.set_margin_bottom(8)
        self.list = Gtk.ListBox()
        self.list.add_css_class("navigation-sidebar")
        self.list.set_selection_mode(Gtk.SelectionMode.SINGLE)
        scroll = Gtk.ScrolledWindow(vexpand=True)
        scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        scroll.set_child(self.list)
        self.navigation.append(scroll)
        self.set_sidebar(self.navigation)
        self.set_show_sidebar(True)

    def add_destination(self, title, icon_name, callback):
        row = Gtk.ListBoxRow()
        box = Gtk.Box(spacing=12)
        box.set_margin_top(10)
        box.set_margin_bottom(10)
        box.set_margin_start(12)
        box.set_margin_end(12)
        box.append(Gtk.Image.new_from_icon_name(icon_name))
        box.append(Gtk.Label(label=title, xalign=0, hexpand=True))
        row.set_child(box)
        self.list.append(row)
        def activate(_list, selected):
            if selected is row:
                callback()
                if self.get_collapsed():
                    self.set_show_sidebar(False)
        self.list.connect("row-activated", activate)
        return row

    def attach_breakpoint(self, window):
        condition = Adw.BreakpointCondition.parse("max-width: 720sp")
        breakpoint = Adw.Breakpoint.new(condition)
        breakpoint.add_setter(self, "collapsed", True)
        breakpoint.add_setter(self, "show-sidebar", False)
        window.add_breakpoint(breakpoint)
        return breakpoint
