"""Material cards, morphing metric tiles and native GTK stack navigation."""
from gi.repository import Gtk, GLib, Pango
from .gtk_model import rgb, draw_contour
from .layout_model import ShapeMorph, surface_role, page_id, duration
from .widgets import set_accessible_label

def card(title=None,subtitle=None,role="surface",child=None):
    """Native container; arbitrary real GTK children retain their semantics."""
    from .layout_model import ROLES
    if role not in ROLES:raise ValueError("Unknown card color role")
    box=Gtk.Box(orientation=Gtk.Orientation.VERTICAL,spacing=10)
    box.add_css_class("elvora-material-card");box.add_css_class("tone-"+role)
    if title:
        label=Gtk.Label(label=title,xalign=0,wrap=True)
        label.add_css_class("elvora-card-title");box.append(label)
    if subtitle:
        label=Gtk.Label(label=subtitle,xalign=0,wrap=True)
        label.add_css_class("elvora-card-subtitle");box.append(label)
    if child is not None:box.append(child)
    return box

class ShapeTile:
    """Read-only metric widget. Retarget with set_shape; update with set_value."""
    def __init__(self,contract,palette,title,value,shape="blossom",role="tertiary"):
        self.contract=contract;self.palette=palette;self.title_text=str(title)
        self.role,self.foreground=surface_role(contract,role)
        self.morph=ShapeMorph(contract,shape);self.tick=0;self.disposed=False
        self.widget=Gtk.Overlay()
        self.widget.add_css_class("elvora-material-tile")
        self.widget.add_css_class("tone-"+role)
        self.area=Gtk.DrawingArea()
        self.area.set_content_width(188);self.area.set_content_height(156)
        self.area.set_can_target(False);self.area.set_draw_func(self.draw)
        self.widget.set_child(self.area)
        # Central, bounded readout; unlike a rectangular card it never accepts
        # arbitrary long content that could extend outside a radial contour.
        inner=Gtk.Box(orientation=Gtk.Orientation.VERTICAL,spacing=2,halign=Gtk.Align.CENTER,valign=Gtk.Align.CENTER)
        inner.set_can_target(False)
        self.title=Gtk.Label(label=self.title_text,ellipsize=Pango.EllipsizeMode.END,max_width_chars=12)
        self.title.add_css_class("elvora-tile-caption")
        self.value=Gtk.Label(ellipsize=Pango.EllipsizeMode.END,max_width_chars=8)
        self.value.add_css_class("elvora-tile-value")
        inner.append(self.title);inner.append(self.value);self.widget.add_overlay(inner)
        self.set_value(value)
        self.settings=Gtk.Settings.get_default()
        self.motion_signal=self.settings.connect("notify::gtk-enable-animations",self._motion_changed)
        self.unmap_signal=self.widget.connect("unmap",lambda *_:self.stop())
    def _now(self):return GLib.get_monotonic_time()/1000
    def _reduced(self):return not self.settings.get_property("gtk-enable-animations") or not self.widget.get_mapped()
    def set_value(self,value):
        text=str(value);self.value.set_text(text)
        set_accessible_label(self.widget,self.title_text+": "+text)
    def set_shape(self,shape):
        if self.disposed:raise RuntimeError("Tile disposed")
        self.morph.retarget(shape,self._now(),self._reduced())
        if self.morph.running and not self.tick:self.tick=self.widget.add_tick_callback(self._frame)
        elif not self.morph.running and self.tick:self.stop()
        self.area.queue_draw()
    def _frame(self,*_):
        if self._reduced() or self._now()-self.morph.started>=duration(self.contract,True,"shape"):
            self.morph.finish();self.tick=0;self.area.queue_draw();return GLib.SOURCE_REMOVE
        self.area.queue_draw();return GLib.SOURCE_CONTINUE
    def stop(self):
        if self.tick:self.widget.remove_tick_callback(self.tick);self.tick=0
        self.morph.finish();self.area.queue_draw()
    def _motion_changed(self,*_):
        if self._reduced():self.stop()
    def set_palette(self,palette):
        self.palette=palette;self.area.queue_draw()
    def draw(self,_area,context,width,height,*_):
        if width<=0 or height<=0:return
        draw_contour(context,self.morph.sample(width,height,self._now()))
        context.set_source_rgb(*rgb(self.palette[self.role]));context.fill()
    def dispose(self):
        if self.disposed:return
        self.disposed=True;self.stop()
        if self.motion_signal:self.settings.disconnect(self.motion_signal);self.motion_signal=0
        if self.unmap_signal:self.widget.disconnect(self.unmap_signal);self.unmap_signal=0

class _StackNavigation:
    def __init__(self,contract,transition):
        self.contract=contract;self.pages={};self.disposed=False
        self.stack=Gtk.Stack(hexpand=True,vexpand=True)
        self.stack.set_transition_type(transition)
        self.settings=Gtk.Settings.get_default()
        self.motion_signal=self.settings.connect("notify::gtk-enable-animations",self._motion_changed)
        self._motion_changed()
    def _motion_changed(self,*_):
        enabled=self.settings.get_property("gtk-enable-animations")
        self.stack.set_transition_duration(duration(self.contract,enabled))
    def add_page(self,key,title,child,icon=None):
        if self.disposed:raise RuntimeError("Navigation disposed")
        key=page_id(key)
        if key in self.pages:raise ValueError("Duplicate page")
        if not isinstance(title,str) or not title.strip():raise ValueError("Page title required")
        if child.get_parent() is not None:raise ValueError("Page already parented")
        page=self.stack.add_titled(child,key,title)
        if icon:page.set_icon_name(icon)
        self.pages[key]=child
        return page
    def select(self,key):
        if self.disposed:raise RuntimeError("Navigation disposed")
        if key not in self.pages:raise ValueError("Unknown page")
        self.stack.set_visible_child_name(key)
    @property
    def selected(self):return self.stack.get_visible_child_name()
    def set_palette(self,_palette):
        # Native children get the scoped CSS provider from MaterialTheme.
        pass
    def dispose(self):
        if self.disposed:return
        self.disposed=True
        if self.motion_signal:self.settings.disconnect(self.motion_signal);self.motion_signal=0

class AnimatedTabs(_StackNavigation):
    def __init__(self,contract):
        super().__init__(contract,Gtk.StackTransitionType.SLIDE_LEFT_RIGHT)
        self.widget=Gtk.Box(orientation=Gtk.Orientation.VERTICAL,spacing=8)
        self.widget.add_css_class("elvora-tabs-root")
        self.switcher=Gtk.StackSwitcher(stack=self.stack,halign=Gtk.Align.CENTER)
        self.switcher.add_css_class("elvora-material-tabs")
        self.widget.append(self.switcher);self.widget.append(self.stack)

class SidebarView(_StackNavigation):
    def __init__(self,contract):
        super().__init__(contract,Gtk.StackTransitionType.CROSSFADE)
        self.widget=Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL,spacing=10)
        self.widget.add_css_class("elvora-sidebar-root")
        self.sidebar=Gtk.StackSidebar(stack=self.stack)
        self.sidebar.add_css_class("elvora-material-sidebar")
        self.sidebar.set_size_request(176,-1)
        scroll=Gtk.ScrolledWindow(hscrollbar_policy=Gtk.PolicyType.NEVER,vscrollbar_policy=Gtk.PolicyType.AUTOMATIC)
        scroll.set_min_content_width(176);scroll.set_child(self.sidebar)
        self.revealer=Gtk.Revealer(transition_type=Gtk.RevealerTransitionType.SLIDE_RIGHT,reveal_child=True)
        self.revealer.set_child(scroll)
        self.widget.append(self.revealer);self.widget.append(self.stack)
        self._motion_changed()
    def _motion_changed(self,*_):
        super()._motion_changed()
        if hasattr(self,"revealer"):
            self.revealer.set_transition_duration(duration(self.contract,self.settings.get_property("gtk-enable-animations"),"shape"))
    def set_sidebar_visible(self,visible):
        if self.disposed:raise RuntimeError("Navigation disposed")
        visible=bool(visible)
        if not visible and self.sidebar.get_root():
            focus=self.sidebar.get_root().get_focus()
            if focus and (focus is self.sidebar or focus.is_ancestor(self.sidebar)):
                child=self.stack.get_visible_child()
                if child:child.child_focus(Gtk.DirectionType.TAB_FORWARD)
        self.revealer.set_reveal_child(visible)
    @property
    def sidebar_visible(self):return self.revealer.get_reveal_child()
