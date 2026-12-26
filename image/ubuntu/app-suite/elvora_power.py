"""Event-driven UPower integration for the Manager window."""
from gi.repository import Adw, Gio, GLib, Gtk
from elvora_manager import PROFILES, battery_summary, profile_state

UP='org.freedesktop.UPower'
PPD=UP+'.PowerProfiles'
SOURCES={
    'battery': (UP,'/org/freedesktop/UPower/devices/DisplayDevice',UP+'.Device'),
    'profiles': (PPD,'/org/freedesktop/UPower/PowerProfiles',PPD),
}


class PowerPage:
    def __init__(self):
        self.page=Adw.PreferencesPage()
        self.cancel=None
        self.proxies={}
        self.busy=False
        battery=Adw.PreferencesGroup(title='Smart Power')
        self.charge=Adw.ActionRow(title='Battery')
        self.level=Gtk.ProgressBar(width_request=100,valign=Gtk.Align.CENTER)
        self.charge.add_suffix(self.level)
        battery.add(self.charge)
        self.page.add(battery)
        self.group=Adw.PreferencesGroup(title='Power profile')
        self.buttons={}
        for key,(title,description) in PROFILES.items():
            row=Adw.ActionRow(title=title,subtitle=description)
            button=Gtk.Button(label='Use',valign=Gtk.Align.CENTER)
            button.set_tooltip_text('Use '+title)
            button.connect('clicked',self.select,key)
            row.add_suffix(button)
            row.set_activatable_widget(button)
            self.buttons[key]=button
            self.group.add(row)
        self.page.add(self.group)
        self.error=Gtk.Label(wrap=True,xalign=0)
        self.error.add_css_class('error')
        self.group.add(self.error)
        source=Gio.SettingsSchemaSource.get_default()
        schema=source.lookup('org.gnome.settings-daemon.plugins.power',True)
        key='power-saver-profile-on-low-battery'
        if schema and schema.has_key(key):
            self.settings=Gio.Settings.new_full(schema,None,None)
            auto=Adw.SwitchRow(title='Power Saver on low battery',
                               subtitle='Let GNOME switch automatically when the battery is low')
            self.settings.bind(key,auto,'active',Gio.SettingsBindFlags.DEFAULT)
            battery.add(auto)
            self.auto=auto
        self.page.connect('map',self.open)
        self.page.connect('unmap',self.close)
        self.update()

    def open(self,*_):
        if self.cancel:
            return
        self.cancel=Gio.Cancellable()
        for name,(bus,path,iface) in SOURCES.items():
            Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM,Gio.DBusProxyFlags.NONE,None,
                bus,path,iface,self.cancel,self.ready,(name,self.cancel))

    def ready(self,source,result,context):
        name,token=context
        try:
            proxy=Gio.DBusProxy.new_for_bus_finish(result)
        except GLib.Error:
            return
        if token is not self.cancel:
            return
        ids=[proxy.connect(event,self.update) for event in ('g-properties-changed','notify::g-name-owner')]
        self.proxies[name]=(proxy,ids)
        self.update()

    def properties(self,name):
        if name not in self.proxies:
            return {}
        proxy=self.proxies[name][0]
        if not proxy.get_name_owner():
            return {}
        return {key:value.unpack() for key in proxy.get_cached_property_names() or []
                if (value:=proxy.get_cached_property(key)) is not None}

    def update(self,*_):
        battery=self.properties('battery')
        text,level=battery_summary(battery)
        self.charge.set_subtitle(text)
        self.level.set_visible(level is not None)
        self.level.set_fraction(level or 0)
        props=self.properties('profiles')
        state=profile_state(props)
        if hasattr(self,'auto'):
            self.auto.set_visible(bool(battery.get('IsPresent') and 'power-saver' in state))
        note='Performance is currently limited' if props.get('PerformanceDegraded') else ''
        self.group.set_description(note if state else 'No system power profiles available')
        for key,button in self.buttons.items():
            active=state.get(key,False)
            button.set_label('Active' if active else 'Use' if key in state else 'Unavailable')
            button.set_sensitive(key in state and not active and not self.busy)
            if active:
                button.add_css_class('suggested-action')
            else:
                button.remove_css_class('suggested-action')
        self.error.set_visible(bool(self.error.get_text()))

    def select(self,button,key):
        if self.busy or profile_state(self.properties('profiles')).get(key) is not False:
            return
        self.busy=True
        self.error.set_text('')
        self.update()
        proxy=self.proxies['profiles'][0]
        params=GLib.Variant('(ssv)',(PPD,'ActiveProfile',GLib.Variant('s',key)))
        proxy.call('org.freedesktop.DBus.Properties.Set',params,Gio.DBusCallFlags.NONE,
                   5000,self.cancel,self.finished,self.cancel)

    def finished(self,proxy,result,token):
        try:
            proxy.call_finish(result)
            message=''
        except GLib.Error:
            message='Could not change the power profile. Check availability and permissions.'
        if token is self.cancel:
            self.busy=False
            self.error.set_text(message)
            self.update()

    def close(self,*_):
        if self.cancel:
            self.cancel.cancel()
        self.cancel=None
        for proxy,ids in self.proxies.values():
            for signal in ids:
                proxy.disconnect(signal)
        self.proxies.clear()
        self.busy=False
        self.error.set_text('')
        self.update()
