import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import St from 'gi://St';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

export default class ElvoraGreeter extends Extension {
    enable() {
        if (!Main.sessionMode.isGreeter)
            return;
        this._cancel = new Gio.Cancellable();
        this._proxies = [];
        this._box = new St.BoxLayout({
            orientation: Clutter.Orientation.VERTICAL,
            style_class: 'elvora-greeter-widget',
            reactive: false, can_focus: false, opacity: 0,
        });
        this._clock = new St.Label({style_class: 'elvora-greeter-clock',
            x_align: Clutter.ActorAlign.CENTER});
        this._date = new St.Label({style_class: 'elvora-greeter-date',
            x_align: Clutter.ActorAlign.CENTER});
        this._status = new St.Label({style_class: 'elvora-greeter-status',
            x_align: Clutter.ActorAlign.CENTER});
        for (const actor of [this._clock, this._date, this._status])
            this._box.add_child(actor);
        this._box.set_width(360);
        Main.layoutManager.addChrome(this._box, {affectsInputRegion: false});
        this._position();
        this._monitors = Main.layoutManager.connect('monitors-changed', () => this._position());
        this._tick();
        this._timer = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            this._tick();
            return GLib.SOURCE_CONTINUE;
        });
        this._watch('org.freedesktop.UPower', '/org/freedesktop/UPower/devices/DisplayDevice',
            'org.freedesktop.UPower.Device', '_power');
        this._watch('org.freedesktop.NetworkManager', '/org/freedesktop/NetworkManager',
            'org.freedesktop.NetworkManager', '_network');
        if (St.Settings.get().enable_animations)
            this._box.ease({opacity: 255, duration: 280, mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        else
            this._box.opacity = 255;
        console.log('ELVORA_GDM_WIDGETS_READY');
    }

    _position() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!this._box)
            return;
        // Never place the decorative widget over the native authentication form
        // on small displays. The native panel indicators remain available.
        if (!monitor || monitor.height < 720 || monitor.width < 640) {
            this._box.hide();
            return;
        }
        this._box.set_position(Math.round(monitor.x + (monitor.width - 360) / 2),
            Math.round(monitor.y + Math.min(72, monitor.height * 0.075)));
        this._box.show();
    }

    _tick() {
        if (!this._box)
            return;
        const now = GLib.DateTime.new_now_local();
        this._clock.text = now.format('%H:%M');
        this._date.text = now.format('%A, %d %B');
        this._updateStatus();
    }

    _watch(name, path, iface, field) {
        const cancellable = this._cancel;
        Gio.DBusProxy.new_for_bus(Gio.BusType.SYSTEM, Gio.DBusProxyFlags.DO_NOT_AUTO_START,
            null, name, path, iface, cancellable, (_source, result) => {
                let proxy;
                try {
                    proxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (_error) {
                    return;
                }
                if (!this._box || this._cancel !== cancellable)
                    return;
                this[field] = proxy;
                const signal = proxy.connect('g-properties-changed', () => this._updateStatus());
                this._proxies.push([proxy, signal]);
                this._updateStatus();
            });
    }

    _value(proxy, key) {
        return proxy?.get_cached_property(key)?.deepUnpack();
    }

    _updateStatus() {
        if (!this._status)
            return;
        const items = [];
        const state = this._value(this._network, 'State');
        const type = this._value(this._network, 'PrimaryConnectionType');
        if (typeof state === 'number' && state >= 50) {
            if (type === '802-11-wireless')
                items.push('Wi-Fi');
            else if (type === '802-3-ethernet')
                items.push('Ethernet');
            else
                items.push('Network connected');
        } else if (typeof state === 'number' && state > 0) {
            items.push(state === 40 ? 'Connecting…' : 'Offline');
        }
        const percentage = this._value(this._power, 'Percentage');
        if (this._value(this._power, 'IsPresent') === true &&
            this._value(this._power, 'Type') === 2 &&
            typeof percentage === 'number' && Number.isFinite(percentage))
            items.push(`Battery ${Math.round(Math.max(0, Math.min(100, percentage)))}%`);
        this._status.text = items.join('  ·  ');
        this._status.visible = items.length > 0;
    }

    disable() {
        this._cancel?.cancel();
        this._cancel = null;
        if (this._timer)
            GLib.source_remove(this._timer);
        this._timer = 0;
        if (this._monitors)
            Main.layoutManager.disconnect(this._monitors);
        this._monitors = 0;
        for (const [proxy, signal] of this._proxies ?? [])
            proxy.disconnect(signal);
        this._proxies = [];
        this._power = this._network = null;
        if (this._box) {
            this._box.remove_all_transitions();
            Main.layoutManager.removeChrome(this._box);
            this._box.destroy();
        }
        this._box = this._clock = this._date = this._status = null;
    }
}
