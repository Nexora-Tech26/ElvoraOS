"""Native, keyboard-accessible Material Expressive feedback controls."""
from gi.repository import Adw, Gtk, GLib
from .widgets import set_accessible_label
from .feedback_model import ProgressMotion, slider_range, fraction, status_spec, STATES, is_confirmed
from .layout_model import duration

def slider(label,lower=0,upper=100,step=1,value=0,show_value=True,digits=None):
    lower,upper,step,value=slider_range(lower,upper,step,value)
    widget=Gtk.Scale.new_with_range(Gtk.Orientation.HORIZONTAL,lower,upper,step)
    widget.set_value(value);widget.set_draw_value(show_value);widget.set_hexpand(True)
    if digits is not None:
        if type(digits) is not int or not 0<=digits<=6:raise ValueError("Invalid digits")
        widget.set_digits(digits)
    widget.add_css_class("elvora-material-slider")
    set_accessible_label(widget,label)
    return widget

class MaterialProgress:
    def __init__(self,contract,label):
        self.contract=contract
        self.widget=Gtk.ProgressBar(show_text=True,hexpand=True)
        self.widget.add_css_class("elvora-material-progress")
        set_accessible_label(self.widget,label)
        self.motion=ProgressMotion();self.tick=0;self.timer=0
        self.indeterminate=False;self.disposed=False
        self.settings=Gtk.Settings.get_default()
        self.signals=[(self.settings,self.settings.connect("notify::gtk-enable-animations",self.preference_changed)),
                      (self.widget,self.widget.connect("map",self.preference_changed)),
                      (self.widget,self.widget.connect("unmap",self.unmapped))]
        self.set_fraction(0)
    def now(self):return GLib.get_monotonic_time()/1000
    def enabled(self):return self.widget.get_mapped() and self.settings.get_property("gtk-enable-animations")
    def stop(self):
        if self.tick:self.widget.remove_tick_callback(self.tick);self.tick=0
        if self.timer:GLib.source_remove(self.timer);self.timer=0
    def set_fraction(self,value):
        value=fraction(value)
        if self.disposed:return
        self.stop();self.indeterminate=False
        self.motion.retarget(value,self.now(),duration(self.contract,self.enabled(),"panel"))
        self.widget.set_fraction(self.motion.sample(self.now()))
        self.widget.set_text(f"{value:.0%}")
        if self.motion.running:self.tick=self.widget.add_tick_callback(self.on_frame)
    def on_frame(self,*_):
        self.widget.set_fraction(self.motion.sample(self.now()))
        if not self.motion.running:self.tick=0;return GLib.SOURCE_REMOVE
        return GLib.SOURCE_CONTINUE
    def set_indeterminate(self,text="Working…"):
        if self.disposed:return
        self.stop();self.motion.finish();self.indeterminate=True
        self.widget.set_fraction(0);self.widget.set_text(text)
        if self.enabled():
            self.widget.pulse()
            self.timer=GLib.timeout_add(100,self.pulse)
    def pulse(self):
        if not self.indeterminate or not self.enabled():self.timer=0;return GLib.SOURCE_REMOVE
        self.widget.pulse();return GLib.SOURCE_CONTINUE
    def preference_changed(self,*_):
        if self.disposed:return
        if self.indeterminate:self.set_indeterminate(self.widget.get_text())
        elif not self.enabled():
            self.stop();self.widget.set_fraction(self.motion.finish())
    def unmapped(self,*_):
        self.stop()
        self.widget.set_fraction(0 if self.indeterminate else self.motion.finish())
    def set_palette(self,palette):pass
    def dispose(self):
        if self.disposed:return
        self.disposed=True;self.stop()
        for obj,signal in self.signals:obj.disconnect(signal)
        self.signals.clear()

class StatusView:
    def __init__(self,contract):
        self.contract=contract;self.disposed=False;self.state=None
        self.widget=Gtk.Stack(transition_type=Gtk.StackTransitionType.CROSSFADE)
        self.widget.add_css_class("elvora-material-status")
        self.settings=Gtk.Settings.get_default()
        self.signal=self.settings.connect("notify::gtk-enable-animations",self.preference_changed)
        self.labels={}
        for state in STATES:
            icon,title=status_spec(state)
            row=Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL,spacing=10)
            row.add_css_class("status-"+state)
            row.append(Gtk.Image.new_from_icon_name(icon))
            label=Gtk.Label(label=title,xalign=0,wrap=True,hexpand=True)
            row.append(label);self.labels[state]=label
            self.widget.add_named(row,state)
        self.preference_changed();self.set_state("idle")
    def preference_changed(self,*_):
        self.widget.set_transition_duration(duration(self.contract,self.settings.get_property("gtk-enable-animations"),"press"))
    def set_state(self,state,message=None):
        _,title=status_spec(state)
        if self.disposed:return
        text=title if not message else f"{title}: {message}"
        changed=self.state!=state or self.labels[state].get_text()!=text
        self.labels[state].set_text(text);self.state=state;self.widget.set_visible_child_name(state)
        if changed and self.widget.get_mapped() and hasattr(self.widget,"announce"):
            self.widget.announce(text,Gtk.AccessibleAnnouncementPriority.MEDIUM)
    def set_palette(self,palette):pass
    def dispose(self):
        if self.disposed:return
        self.disposed=True;self.settings.disconnect(self.signal)

def confirmation(heading,body,on_result,confirm_label="Confirm",cancel_label="Cancel",destructive=False):
    dialog=Adw.AlertDialog.new(heading,body)
    dialog.set_heading_use_markup(False);dialog.set_body_use_markup(False)
    dialog.add_css_class("elvora-material-dialog")
    dialog.add_response("cancel",cancel_label);dialog.add_response("confirm",confirm_label)
    dialog.set_default_response("cancel");dialog.set_close_response("cancel")
    dialog.set_response_appearance("confirm",Adw.ResponseAppearance.DESTRUCTIVE if destructive else Adw.ResponseAppearance.SUGGESTED)
    resolved=False
    def response(_dialog,choice):
        nonlocal resolved
        if resolved:return
        resolved=True
        if on_result:on_result(is_confirmed(choice))
    dialog.connect("response",response)
    return dialog
