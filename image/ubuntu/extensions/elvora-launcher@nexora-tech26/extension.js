import St from 'gi://St';
import Clutter from 'gi://Clutter';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class ElvoraLauncher extends Extension {
    enable() {
        this._button = new St.Button({
            style_class: 'elvora-launcher-island',
            can_focus: true,
            reactive: true,
            accessible_name: 'Open applications',
            x_expand: false,
        });
        this._button.set_child(new St.Icon({icon_name: 'view-app-grid-symbolic', icon_size: 26}));
        this._button.set_pivot_point(0.5, 0.5);
        const scale = value => {
            this._button.remove_all_transitions();
            this._button.ease({scale_x: value, scale_y: value, duration: 180,
                mode: Clutter.AnimationMode.EASE_OUT_QUAD});
        };
        this._button.connect('enter-event', () => { scale(1.06); return Clutter.EVENT_PROPAGATE; });
        this._button.connect('leave-event', () => { scale(1); return Clutter.EVENT_PROPAGATE; });
        this._button.connect('notify::pressed', () => scale(this._button.pressed ? 0.92 : (this._button.hover ? 1.06 : 1)));
        this._button.connect('clicked', () => Main.overview.showApps());
        Main.layoutManager.addChrome(this._button, {affectsStruts: false, trackFullscreen: true});
        this._monitorId = Main.layoutManager.connect('monitors-changed', () => this._position());
        this._showId = Main.overview.connect('showing', () => this._button.hide());
        this._hideId = Main.overview.connect('hidden', () => this._position());
        this._position();
    }

    _position() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor) { this._button.hide(); return; }
        this._button.set_position(Math.round(monitor.x + (monitor.width - 56) / 2), monitor.y + monitor.height - 68);
        if (!Main.overview.visible) this._button.show();
    }

    disable() {
        if (this._monitorId) Main.layoutManager.disconnect(this._monitorId);
        if (this._showId) Main.overview.disconnect(this._showId);
        if (this._hideId) Main.overview.disconnect(this._hideId);
        if (this._button) {
            this._button.remove_all_transitions();
            Main.layoutManager.removeChrome(this._button);
            this._button.destroy();
        }
        this._button = null;
        this._monitorId = this._showId = this._hideId = 0;
    }
}
