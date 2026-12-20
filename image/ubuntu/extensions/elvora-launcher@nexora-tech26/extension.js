import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';

import {geometry, selectApps} from './taskbar-model.js';

export default class ElvoraTaskbar extends Extension {
    enable() {
        this._signals = [];
        this._appSystem = Shell.AppSystem.get_default();
        this._favorites = AppFavorites.getAppFavorites();
        this._tracker = Shell.WindowTracker.get_default();
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._root = new St.BoxLayout({style_class: 'elvora-taskbar', reactive: false});
        this._left = this._island();
        this._apps = this._island();
        this._right = this._island();
        for (const island of [this._left, this._apps, this._right])
            this._root.add_child(island);

        Main.layoutManager.addChrome(this._root, {affectsStruts: true, trackFullscreen: true});
        this._connect(Main.layoutManager, 'monitors-changed', () => this._rebuild());
        this._connect(Main.overview, 'showing', () => this._root.hide());
        this._connect(Main.overview, 'hidden', () => this._position());
        this._connect(this._appSystem, 'app-state-changed', () => this._refreshApps());
        this._connect(this._favorites, 'changed', () => this._refreshApps());
        this._connect(this._appSystem, 'installed-changed', () => this._refreshApps());
        this._connect(this._tracker, 'notify::focus-app', () => this._refreshApps());
        this._connect(this._interface, 'changed::color-scheme', () => this._updateTheme());
        this._connect(this._interface, 'changed::icon-theme', () => this._rebuild());
        this._updateTheme();
        this._rebuild();
    }

    _connect(object, signal, callback) {
        this._signals.push([object, object.connect(signal, callback)]);
    }

    _island() {
        return new St.BoxLayout({style_class: 'elvora-taskbar-island', y_align: Clutter.ActorAlign.START});
    }

    _button(name, icon, action) {
        const size = this._geometry.button;
        const button = new St.Button({
            style_class: 'elvora-taskbar-button',
            accessible_name: name, reactive: true, can_focus: true,
            width: size, height: size,
        });
        button.set_child(icon);
        button.connect('clicked', action);
        return button;
    }

    _symbolic(name, icon, action) {
        return this._button(name, new St.Icon({
            icon_name: icon, icon_size: this._geometry.compact ? 20 : 24,
        }), action);
    }

    _updateTheme() {
        const dark = this._interface.get_string('color-scheme') === 'prefer-dark';
        if (dark) this._root.remove_style_class_name('elvora-taskbar-light');
        else this._root.add_style_class_name('elvora-taskbar-light');
    }

    _rebuild() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor) { this._root.hide(); return; }
        this._geometry = geometry(monitor.width);
        const {gap, inset, height} = this._geometry;
        this._root.set_style(`spacing: ${gap}px; padding-bottom: 10px;`);
        this._root.set_height(height);
        for (const island of [this._left, this._apps, this._right])
            island.set_style(`spacing: ${gap}px; padding: ${inset}px;`);
        this._left.destroy_all_children();
        this._right.destroy_all_children();
        this._left.add_child(this._symbolic('Open applications', 'view-app-grid-symbolic',
            () => Main.overview.showApps()));
        for (const [label, icon, dir] of [
            ['Downloads', 'folder-download-symbolic', GLib.UserDirectory.DIRECTORY_DOWNLOAD],
            ['Pictures', 'folder-pictures-symbolic', GLib.UserDirectory.DIRECTORY_PICTURES],
            ['Documents', 'folder-documents-symbolic', GLib.UserDirectory.DIRECTORY_DOCUMENTS],
        ]) {
            this._right.add_child(this._symbolic(label, icon, () => this._openFolder(dir)));
        }
        this._appKey = null;
        this._refreshApps();
    }

    _openFolder(dir) {
        const path = GLib.get_user_special_dir(dir);
        const target = path && GLib.file_test(path, GLib.FileTest.IS_DIR) ? path : GLib.get_home_dir();
        try {
            Gio.AppInfo.launch_default_for_uri(Gio.File.new_for_path(target).get_uri(),
                global.create_app_launch_context(0, -1));
        } catch (error) {
            Main.notify('Unable to open folder', error.message);
        }
    }

    _activate(app) {
        const window = global.display.focus_window;
        if (this._tracker.focus_app?.get_id() === app.get_id() && window &&
            this._tracker.get_window_app(window)?.get_id() === app.get_id() && window.can_minimize()) {
            window.minimize();
        } else {
            app.activate();
        }
    }

    _refreshApps() {
        if (!this._geometry) return;
        const favorites = this._favorites.getFavorites();
        const running = this._appSystem.get_running();
        const byId = new Map([...favorites, ...running].map(app => [app.get_id(), app]));
        const focused = this._tracker.focus_app?.get_id();
        const runningIds = new Set(running.map(app => app.get_id()));
        const selection = selectApps(favorites.map(app => app.get_id()),
            [...runningIds], focused, this._geometry.capacity);
        const key = JSON.stringify(selection);
        if (this._appKey !== key) {
            this._appKey = key;
            this._apps.destroy_all_children();
            this._appButtons = new Map();
            for (const id of selection.ids) {
                const app = byId.get(id);
                const content = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_align: Clutter.ActorAlign.CENTER,
                    y_align: Clutter.ActorAlign.CENTER, style_class: 'elvora-taskbar-app-content'});
                content.add_child(app.create_icon_texture(this._geometry.compact ? 24 : 30));
                const indicator = new St.Widget({style_class: 'elvora-taskbar-indicator',
                    x_align: Clutter.ActorAlign.CENTER});
                content.add_child(indicator);
                const button = this._button(app.get_name(), content, () => this._activate(app));
                this._appButtons.set(id, button);
                this._apps.add_child(button);
            }
            if (selection.overflow || selection.ids.length === 0)
                this._apps.add_child(this._symbolic('Window overview', 'view-more-symbolic',
                    () => Main.overview.show()));
        }
        for (const [id, button] of this._appButtons) {
            for (const [cls, enabled] of [['running', runningIds.has(id)], ['focused', id === focused]]) {
                if (enabled) button.add_style_class_name(cls);
                else button.remove_style_class_name(cls);
            }
        }
        this._position();
    }

    _position() {
        const monitor = Main.layoutManager.primaryMonitor;
        if (!monitor || !this._geometry) { this._root.hide(); return; }
        const [, width] = this._root.get_preferred_width(-1);
        this._root.set_position(Math.round(monitor.x + (monitor.width - width) / 2),
            monitor.y + monitor.height - this._geometry.height);
        if (!Main.overview.visible && !monitor.inFullscreen)
            this._root.show();
    }

    disable() {
        for (const [object, id] of this._signals ?? []) object.disconnect(id);
        if (this._root) {
            Main.layoutManager.removeChrome(this._root);
            this._root.destroy();
        }
        this._signals = [];
        this._root = this._left = this._apps = this._right = null;
        this._appSystem = this._favorites = this._tracker = this._interface = null;
        this._geometry = this._appKey = this._appButtons = null;
    }
}
