"""Native GTK4 controls with Elvora's opt-in shape and palette layer."""
import itertools
import gi
gi.require_version("Gtk","4.0")
gi.require_version("Adw","1")
gi.require_foreign("cairo")
from gi.repository import Gtk, Gdk, Gio, GLib, GObject
from .gtk_model import (load_contract, active_palette, state_dir, select_state,
                        component_colors, rgb, draw_contour, ShapeTransition)
from .style import widget_css, validate_palette

def set_accessible_label(widget,label):
    # Accommodate GI versions that require an explicit GValue array.
    try:
        widget.update_property([Gtk.AccessibleProperty.LABEL],[label])
    except TypeError:
        value=GObject.Value()
        value.init(GObject.TYPE_STRING)
        value.set_string(label)
        widget.update_property([Gtk.AccessibleProperty.LABEL],[value])

class ExpressiveButton:
    def __init__(self,contract,palette,component,label,toggle=False):
        self.contract=contract;self.palette=palette;self.component=component
        self.transition=ShapeTransition(contract,component);self.tick=0;self.disposed=False
        self.button=Gtk.ToggleButton() if toggle else Gtk.Button()
        self.button.add_css_class("elvora-shape-button")
        self.button.add_css_class(contract["components"][component]["role"])
        self.button.set_focusable(True)
        self.button.set_tooltip_text(label)
        self.area=Gtk.DrawingArea()
        self.area.set_can_target(False)
        self.area.set_content_width(contract["components"][component]["minimum"][0])
        self.area.set_content_height(contract["components"][component]["minimum"][1])
        self.area.set_draw_func(self.draw)
        self.label=Gtk.Label(label=label)
        self.label.set_can_target(False)
        self.label.set_margin_start(12)
        self.label.set_margin_end(12)
        overlay=Gtk.Overlay();overlay.set_child(self.area)
        overlay.add_overlay(self.label)
        overlay.set_measure_overlay(self.label, True)
        self.button.set_child(overlay)
        # Native button role/actions remain intact; explicitly name custom child.
        set_accessible_label(self.button,label)
        self.settings=Gtk.Settings.get_default()
        self.motion_signal=self.settings.connect("notify::gtk-enable-animations",self.preference_changed)
        self.button_signals=[self.button.connect("state-flags-changed",self.state_changed),
                             self.button.connect("unmap",lambda *_:self.stop())]
        if toggle:self.button_signals.append(self.button.connect("toggled",self.state_changed))

    def now(self):return GLib.get_monotonic_time()/1000
    def stopped(self):return not self.settings.get_property("gtk-enable-animations") or not self.button.get_mapped()
    def state_changed(self,*_):
        if self.disposed:return
        flags=self.button.get_state_flags()
        state=select_state(disabled=not self.button.is_sensitive(),pressed=bool(flags&Gtk.StateFlags.ACTIVE),
            selected=(isinstance(self.button,Gtk.ToggleButton) and self.button.get_active()),
            hover=bool(flags&Gtk.StateFlags.PRELIGHT))
        self.transition.retarget(state,self.now(),self.stopped())
        if self.transition.running and not self.tick:
            self.tick=self.button.add_tick_callback(self.on_frame)
        elif not self.transition.running and self.tick:
            self.stop()
        self.area.queue_draw()
    def on_frame(self,widget,clock,*_):
        if self.stopped() or self.now()-self.transition.start>=self.contract["tokens"]["motion"]["shape"]:
            self.transition.finish();self.tick=0;self.area.queue_draw();return GLib.SOURCE_REMOVE
        self.area.queue_draw()
        return GLib.SOURCE_CONTINUE
    def stop(self):
        if self.tick:self.button.remove_tick_callback(self.tick);self.tick=0
        self.transition.finish();self.area.queue_draw()
    def preference_changed(self,*_):
        if self.stopped():self.stop()
    def set_palette(self,palette):
        self.palette=palette;self.area.queue_draw()
    def draw(self,_area,context,width,height,*_):
        if width<=0 or height<=0:return
        bg,_fg=component_colors(self.contract,self.palette,self.component,self.transition.state)
        draw_contour(context,self.transition.sample(width,height,self.now()))
        context.set_source_rgb(*rgb(bg));context.fill()
    def dispose(self):
        if self.disposed:return
        self.disposed=True;self.stop()
        for signal in self.button_signals:self.button.disconnect(signal)
        self.button_signals.clear()
        if self.motion_signal:self.settings.disconnect(self.motion_signal);self.motion_signal=0

_theme_ids=itertools.count(1)

class MaterialTheme:
    """One explicit, application-local provider; call dispose when finished.

    Root opt-in keeps unmodified GTK/libadwaita widgets and other apps intact.
    """
    def __init__(self,root,contract=None,mode=None,watch=True):
        self.root=root
        self.contract=contract if contract is not None else load_contract()
        self.explicit_mode=mode
        self.display=root.get_display()
        self.settings=Gtk.Settings.get_for_display(self.display)
        self.controls=[]
        self.layouts=[]
        self.on_changed=None
        self.provider=None
        self.monitor=None
        self.disposed=False
        self.scope="elvora-material-"+str(next(_theme_ids))
        root.add_css_class(self.scope)
        self.signal=self.settings.connect("notify::gtk-enable-animations",self._motion_changed)
        self.refresh()
        if watch:self._watch()
    def _motion_changed(self,*_):self.refresh()
    def set_mode(self,mode):
        if mode not in (None,"light","dark"):raise ValueError("Invalid color mode")
        self.explicit_mode=mode;self.refresh()
    def refresh(self):
        if self.disposed:return
        mode,palette=active_palette(self.contract,self.explicit_mode)
        palette=validate_palette(palette)
        css=widget_css(palette,self.settings.get_property("gtk-enable-animations")).replace(".elvora-material ", "."+self.scope+" ")
        provider=Gtk.CssProvider()
        errors=[]
        provider.connect("parsing-error",lambda _p,_section,error:errors.append(str(error)))
        provider.load_from_data(css.encode())
        if errors:raise ValueError("Material CSS failed: "+"; ".join(errors))
        if self.provider:Gtk.StyleContext.remove_provider_for_display(self.display,self.provider)
        Gtk.StyleContext.add_provider_for_display(self.display,provider,Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
        self.provider=provider;self.mode=mode;self.palette=palette
        for control in [*self.controls,*self.layouts]:control.set_palette(palette)
        if self.on_changed:self.on_changed()
    def _watch(self):
        try:
            path=state_dir();path.mkdir(parents=True,mode=0o700,exist_ok=True)
            self.monitor=Gio.File.new_for_path(str(path)).monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES,None)
            self.monitor.connect("changed",self._changed)
        except (GLib.Error,OSError):pass
    def _changed(self,_monitor,file,other,_event):
        if any(f and f.get_basename()=="palette.json" for f in (file,other)):
            self.refresh()
    def button(self,label,component="textButton",toggle=False):
        if self.disposed:raise RuntimeError("Theme is disposed")
        if component not in self.contract["components"]:raise ValueError("Unknown component")
        control=ExpressiveButton(self.contract,self.palette,component,label,toggle)
        self.controls.append(control)
        return control.button
    def _track_layout(self,layout):
        if self.disposed:
            layout.dispose();raise RuntimeError("Theme is disposed")
        self.layouts.append(layout);return layout
    def shape_tile(self,title,value,shape="blossom",role="tertiary"):
        from .containers import ShapeTile
        return self._track_layout(ShapeTile(self.contract,self.palette,title,value,shape,role))
    def tabs(self):
        from .containers import AnimatedTabs
        return self._track_layout(AnimatedTabs(self.contract))
    def sidebar(self):
        from .containers import SidebarView
        return self._track_layout(SidebarView(self.contract))
    def progress(self,label):
        from .feedback import MaterialProgress
        return self._track_layout(MaterialProgress(self.contract,label))
    def status_view(self):
        from .feedback import StatusView
        return self._track_layout(StatusView(self.contract))
    def dispose(self):
        if self.disposed:return
        self.disposed=True
        self.on_changed=None
        for control in [*self.controls,*self.layouts]:control.dispose()
        self.controls.clear();self.layouts.clear()
        if self.monitor:self.monitor.cancel();self.monitor=None
        if self.signal:self.settings.disconnect(self.signal);self.signal=0
        if self.provider:Gtk.StyleContext.remove_provider_for_display(self.display,self.provider);self.provider=None
        self.root.remove_css_class(self.scope)

def switch(label,active=False):
    widget=Gtk.Switch(active=bool(active),valign=Gtk.Align.CENTER)
    widget.add_css_class("elvora-material-switch")
    set_accessible_label(widget,label)
    return widget

def entry(label,placeholder="",text="",search=False):
    widget=Gtk.Entry(placeholder_text=placeholder,text=text,hexpand=True)
    widget.add_css_class("elvora-material-input")
    if search:widget.set_icon_from_icon_name(Gtk.EntryIconPosition.PRIMARY,"system-search-symbolic")
    set_accessible_label(widget,label)
    return widget

def password_entry(label,placeholder=""):
    widget=Gtk.PasswordEntry(placeholder_text=placeholder,show_peek_icon=True,hexpand=True)
    widget.add_css_class("elvora-material-input")
    set_accessible_label(widget,label)
    return widget

def dropdown(label,choices,selected=0):
    choices=list(choices)
    if not choices or any(not isinstance(s,str) or not s for s in choices):raise ValueError("Expected non-empty options")
    if not isinstance(selected,int) or not 0<=selected<len(choices):raise ValueError("Invalid selection")
    widget=Gtk.DropDown.new_from_strings(choices);widget.set_selected(selected)
    widget.add_css_class("elvora-material-dropdown");set_accessible_label(widget,label)
    return widget

def menu_button(label,model,actions=None,namespace="material"):
    """GMenuModel with real GActions, native focus, submenus and check states."""
    if not isinstance(model,Gio.MenuModel):raise TypeError("Expected a Gio.MenuModel")
    if actions is not None and not isinstance(actions,Gio.ActionGroup):raise TypeError("Expected a Gio.ActionGroup")
    widget=Gtk.MenuButton(label=label)
    widget.add_css_class("elvora-material-menu");set_accessible_label(widget,label)
    popover=Gtk.PopoverMenu.new_from_model(model);popover.add_css_class("elvora-material-popup")
    widget.set_popover(popover)
    if actions is not None:widget.insert_action_group(namespace,actions)
    return widget
