"""Native GTK4/libadwaita component foundation for Elvora integrations."""
import json
from pathlib import Path
import gi
gi.require_version("Gtk","4.0")
gi.require_version("Adw","1")
from gi.repository import Gtk, Adw, Gdk, GObject, Gio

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

class IntegratedHeader(Gtk.Box):
    """Native header with contextual actions and window controls."""
    __gtype_name__ = "ElvoraIntegratedHeader"

    def __init__(self, title=""):
        super().__init__(orientation=Gtk.Orientation.VERTICAL)
        self.bar = Adw.HeaderBar()
        self.bar.add_css_class("flat")
        self.bar.add_css_class("elvora-window-header")
        self.bar.set_decoration_layout(":minimize,close")
        self.title_widget = Adw.WindowTitle(title=title)
        self.bar.set_title_widget(self.title_widget)
        self.append(self.bar)

    def set_title(self, title):
        self.title_widget.set_title(title)

    def add_action(self, icon_name, tooltip, callback, end=False):
        button = Gtk.Button.new_from_icon_name(icon_name)
        button.add_css_class("flat")
        button.set_tooltip_text(tooltip)
        button.update_property([Gtk.AccessibleProperty.LABEL], [tooltip])
        button.connect("clicked", lambda _button: callback())
        (self.bar.pack_end if end else self.bar.pack_start)(button)
        return button

    def bind_sidebar(self, sidebar):
        return self.add_action("sidebar-show-symbolic", "Toggle sidebar",
            lambda: sidebar.split.set_show_sidebar(not sidebar.split.get_show_sidebar()))

class InsetFrame(Gtk.Box):
    __gtype_name__="ElvoraInsetFrame"
    def __init__(self,context,title=""):
        super().__init__(orientation=Gtk.Orientation.VERTICAL)
        self.add_css_class("elvora-inset-frame")
        self.context=context
        spacing=context.tokens["geometry"]["spacing"]
        self.set_spacing(spacing)
        self.header=IntegratedHeader(title)
        self.title_widget=self.header.title_widget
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


class InsetSidebar(Gtk.Box):
    """Responsive navigation container with native overlay transitions."""
    __gtype_name__ = "ElvoraInsetSidebar"

    def __init__(self):
        super().__init__()
        self.split = Adw.OverlaySplitView()
        self.split.set_hexpand(True)
        self.split.set_vexpand(True)
        self.append(self.split)
        self.split.set_min_sidebar_width(200)
        self.split.set_max_sidebar_width(320)
        self.split.set_sidebar_width_fraction(0.28)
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
        self.split.set_sidebar(self.navigation)
        self.split.set_show_sidebar(True)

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
                if self.split.get_collapsed():
                    self.split.set_show_sidebar(False)
        self.list.connect("row-activated", activate)
        return row

    def attach_breakpoint(self, window):
        condition = Adw.BreakpointCondition.parse("max-width: 720sp")
        breakpoint = Adw.Breakpoint.new(condition)
        breakpoint.add_setter(self.split, "collapsed", True)
        breakpoint.add_setter(self.split, "show-sidebar", False)
        window.add_breakpoint(breakpoint)
        return breakpoint


class InsetContent(Gtk.Box):
    """Native content surface with optional scrolling and safe child ownership."""
    __gtype_name__ = "ElvoraInsetContent"

    def __init__(self, context, scrollable=True):
        super().__init__(orientation=Gtk.Orientation.VERTICAL)
        self.add_css_class("elvora-inset")
        self.set_hexpand(True)
        self.set_vexpand(True)
        self.set_overflow(Gtk.Overflow.HIDDEN)
        spacing = context.tokens["geometry"]["spacing"]
        self.body = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=spacing)
        for edge in ("top", "bottom", "start", "end"):
            getattr(self.body, "set_margin_" + edge)(spacing)
        self.body.set_hexpand(True)
        self.body.set_vexpand(True)
        if scrollable:
            self.scroll = Gtk.ScrolledWindow(hexpand=True, vexpand=True)
            self.scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
            self.scroll.set_child(self.body)
            self.append(self.scroll)
        else:
            self.scroll = None
            self.append(self.body)

    def set_content(self, widget):
        if widget is not None and not isinstance(widget, Gtk.Widget):
            raise TypeError("Expected Gtk.Widget or None")
        child = self.body.get_first_child()
        if child is widget:
            return
        if widget is not None and widget.get_parent() is not None:
            raise ValueError("Content already has a parent")
        while child is not None:
            self.body.remove(child)
            child = self.body.get_first_child()
        if widget is not None:
            self.body.append(widget)

def install_inset_content(frame, widget, sidebar=None, scrollable=True):
    surface = InsetContent(frame.context, scrollable)
    surface.set_content(widget)
    if sidebar is not None:
        sidebar.split.set_content(surface)
        frame.set_content(sidebar)
    else:
        frame.set_content(surface)
    return surface


def material_button(label="", icon_name=None, variant="filled", callback=None):
    if variant not in ("filled", "tonal", "outlined", "text", "icon"):
        raise ValueError("Unknown Material button variant")
    button = Gtk.Button()
    button.add_css_class("elvora-material-button")
    button.add_css_class("elvora-button-" + variant)
    if icon_name:
        box = Gtk.Box(spacing=8)
        box.append(Gtk.Image.new_from_icon_name(icon_name))
        if variant != "icon":
            box.append(Gtk.Label(label=label))
        elif not label:
            raise ValueError("Icon button requires an accessible label")
        button.set_child(box)
        button.set_tooltip_text(label)
        button.update_property([Gtk.AccessibleProperty.LABEL], [label])
    else:
        if variant == "icon":
            raise ValueError("Icon button requires an icon")
        button.set_label(label)
    if callback:
        button.connect("clicked", lambda _button: callback())
    return button

def connected_buttons(items, on_select):
    group = Gtk.Box(spacing=2)
    group.add_css_class("elvora-connected-buttons")
    previous = None
    for index, label in enumerate(items):
        button = Gtk.ToggleButton(label=label)
        button.add_css_class("elvora-material-button")
        button.add_css_class("elvora-button-tonal")
        if previous is not None:
            button.set_group(previous)
        button.set_active(index == 0)
        button.connect("toggled", lambda b, i=index: on_select(i) if b.get_active() else None)
        group.append(button)
        previous = button
    return group


class MaterialField(Gtk.Box):
    __gtype_name__ = "ElvoraMaterialField"

    def __init__(self, label, kind="text", validator=None):
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=4)
        self.validator = validator
        if kind == "text":
            self.entry = Gtk.Entry()
        elif kind == "password":
            self.entry = Gtk.PasswordEntry(show_peek_icon=True)
        elif kind == "search":
            self.entry = Gtk.SearchEntry()
        else:
            raise ValueError("Unknown field kind")
        self.entry.add_css_class("elvora-material-input")
        caption = Gtk.Label(label=label, xalign=0)
        self.entry.update_property([Gtk.AccessibleProperty.LABEL], [label])
        self.error = Gtk.Label(xalign=0, wrap=True, visible=False)
        self.error.add_css_class("elvora-input-error")
        self.append(caption)
        self.append(self.entry)
        self.append(self.error)
        self.entry.connect("changed", lambda *_: self.validate())

    def validate(self):
        message = self.validator(self.entry.get_text()) if self.validator else None
        self.error.set_label(str(message or ""))
        self.error.set_visible(bool(message))
        if message:
            self.entry.add_css_class("error")
        else:
            self.entry.remove_css_class("error")
        return not bool(message)

def material_switch(label, active=False, callback=None):
    row = Adw.SwitchRow(title=label, active=active)
    if callback:
        row.connect("notify::active", lambda w, p: callback(w.get_active()))
    return row

def material_checkbox(label, active=False, callback=None):
    button = Gtk.CheckButton(label=label, active=active)
    button.add_css_class("elvora-material-check")
    if callback:
        button.connect("toggled", lambda w: callback(w.get_active()))
    return button

def material_slider(label, minimum, maximum, step=1, callback=None):
    if maximum <= minimum or step <= 0:
        raise ValueError("Invalid slider range")
    scale = Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL, minimum, maximum, step)
    scale.set_hexpand(True)
    scale.set_draw_value(True)
    scale.add_css_class("elvora-material-slider")
    scale.update_property([Gtk.AccessibleProperty.LABEL], [label])
    if callback:
        scale.connect("value-changed", lambda w: callback(w.get_value()))
    return scale


class MaterialList(Gtk.Box):
    __gtype_name__ = "ElvoraMaterialList"

    def __init__(self, title="", selectable=False):
        super().__init__(orientation=Gtk.Orientation.VERTICAL, spacing=8)
        if title:
            heading = Gtk.Label(label=title, xalign=0)
            heading.add_css_class("heading")
            self.append(heading)
        self.rows = Gtk.ListBox()
        self.rows.add_css_class("boxed-list")
        self.rows.add_css_class("elvora-material-list")
        self.rows.set_selection_mode(Gtk.SelectionMode.SINGLE if selectable else Gtk.SelectionMode.NONE)
        self.append(self.rows)

    def add_row(self, title, subtitle="", icon=None, callback=None):
        row = Adw.ActionRow(title=title, subtitle=subtitle)
        if icon:
            row.add_prefix(Gtk.Image.new_from_icon_name(icon))
        if callback:
            row.add_suffix(Gtk.Image.new_from_icon_name("go-next-symbolic"))
            row.set_activatable(True)
            row.connect("activated", lambda *_: callback())
        self.rows.append(row)
        return row

class MaterialNavigation(Gtk.Box):
    __gtype_name__ = "ElvoraMaterialNavigation"

    def __init__(self):
        super().__init__(orientation=Gtk.Orientation.VERTICAL)
        self.view = Adw.NavigationView()
        self.view.set_vexpand(True)
        self.view.set_hexpand(True)
        self.append(self.view)
        self.pages = {}

    def add_page(self, tag, title, widget):
        if not tag or tag in self.pages:
            raise ValueError("Page tag must be unique and nonempty")
        if widget.get_parent() is not None:
            raise ValueError("Page content already has a parent")
        page = Adw.NavigationPage.new(widget, title)
        page.set_tag(tag)
        self.view.add(page)
        self.pages[tag] = page
        return page

    def navigate(self, tag):
        if tag not in self.pages:
            raise KeyError(tag)
        if self.view.get_visible_page() != self.pages[tag]:
            self.view.push_by_tag(tag)

    def back(self):
        return self.view.pop()


def material_dialog(heading, body, confirm_label="OK", cancel_label="Cancel",
                    destructive=False, on_response=None):
    """Native adaptive confirmation with Escape and Enter defaults set to Cancel."""
    dialog = Adw.AlertDialog.new(heading, body)
    dialog.add_css_class("elvora-material-dialog")
    dialog.add_response("cancel", cancel_label)
    dialog.add_response("confirm", confirm_label)
    dialog.set_close_response("cancel")
    dialog.set_default_response("cancel")
    appearance = (Adw.ResponseAppearance.DESTRUCTIVE if destructive
                  else Adw.ResponseAppearance.SUGGESTED)
    dialog.set_response_appearance("confirm", appearance)
    if on_response is not None:
        dialog.connect("response", lambda _dialog, response: on_response(response))
    return dialog


def material_menu(model, label="Menu", icon_name="open-menu-symbolic"):
    """Build a keyboard-accessible popup from a Gio.MenuModel of real actions."""
    if not isinstance(model, Gio.MenuModel):
        raise TypeError("Expected Gio.MenuModel")
    button = Gtk.MenuButton()
    if icon_name:
        button.set_icon_name(icon_name)
    else:
        button.set_label(label)
    button.set_tooltip_text(label)
    button.update_property([Gtk.AccessibleProperty.LABEL], [label])
    button.set_menu_model(model)
    button.get_popover().add_css_class("elvora-material-menu")
    return button
