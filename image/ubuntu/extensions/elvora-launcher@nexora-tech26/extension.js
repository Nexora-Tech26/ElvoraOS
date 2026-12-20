import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';

import {geometry, selectApps, intersects, visibility, folderEntries, windowMenuEntries, thumbnailSize} from './taskbar-model.js';

export default class ElvoraTaskbar extends Extension {
    enable() {
        this._signals = [];
        this._menus = [];
        this._blurLayers = [];
        this._holdUntil = 0;
        this._overviewShowing = false;
        this._preferences = this.getSettings();
        this._appSystem = Shell.AppSystem.get_default();
        this._favorites = AppFavorites.getAppFavorites();
        this._tracker = Shell.WindowTracker.get_default();
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._root = new St.BoxLayout({style_class: 'elvora-taskbar', reactive: false});
        this._left = this._island();
        this._apps = this._island();
        this._right = this._island();

        this._menuManager = new PopupMenu.PopupMenuManager(this._root);
        this._configureChrome();
        this._connect(Main.layoutManager, 'monitors-changed', () => this._rebuild());
        this._connect(Main.overview, 'showing', () => { this._overviewShowing = true; this._syncVisibility(); });
        this._connect(Main.overview, 'hidden', () => { this._overviewShowing = false; this._position(); });
        this._connect(this._appSystem, 'app-state-changed', () => this._queueRefresh());
        this._connect(this._favorites, 'changed', () => this._queueRefresh());
        this._connect(this._appSystem, 'installed-changed', () => this._queueRefresh());
        this._connect(this._tracker, 'notify::focus-app', () => this._queueRefresh());
        this._connect(this._interface, 'changed::color-scheme', () => this._updateTheme());
        this._connect(this._interface, 'changed::icon-theme', () => this._rebuild());
        this._connect(Main.sessionMode, 'updated', () => this._syncVisibility());
        this._connect(this._preferences, 'changed::auto-hide', () => this._configureChrome());
        this._connect(this._preferences, 'changed::blur', () => this._syncBlur());
        this._updateTheme();
        this._syncBlur();
        this._rebuild();
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            this._syncVisibility();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _connect(object, signal, callback) {
        this._signals.push([object, object.connect(signal, callback)]);
    }

    _island() {
        const wrapper = new St.Widget({layout_manager: new Clutter.BinLayout(),
            y_align: Clutter.ActorAlign.START});
        // Native background blur is rectangular: keep its bounds inside the
        // capsule, with the rounded tint and crisp icons on a separate layer.
        const backdrop = new St.Widget({style_class: 'elvora-taskbar-backdrop',
            x_expand: true, y_expand: true, x_align: Clutter.ActorAlign.FILL,
            y_align: Clutter.ActorAlign.FILL, reactive: false,
            margin_top: 10, margin_bottom: 10, margin_left: 10, margin_right: 10});
        wrapper.add_child(backdrop);
        this._blurLayers.push(backdrop);
        const island = new St.BoxLayout({style_class: 'elvora-taskbar-island',
            x_expand: true, y_expand: true, y_align: Clutter.ActorAlign.FILL});
        wrapper.add_child(island);
        this._root.add_child(wrapper);
        return island;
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
        this._destroyMenus();
        this._left.destroy_all_children();
        this._right.destroy_all_children();
        this._left.add_child(this._symbolic('Open applications', 'view-app-grid-symbolic',
            () => Main.overview.showApps()));
        for (const [label, icon, dir] of [
            ['Downloads', 'folder-download-symbolic', GLib.UserDirectory.DIRECTORY_DOWNLOAD],
            ['Pictures', 'folder-pictures-symbolic', GLib.UserDirectory.DIRECTORY_PICTURES],
            ['Documents', 'folder-documents-symbolic', GLib.UserDirectory.DIRECTORY_DOCUMENTS],
        ]) {
            const button = this._symbolic(label, icon, () => record.menu.toggle());
            const record = this._createMenu(button, 'folder',
                menu => this._populateFolder(record, dir, label));
            record.menu.connect('open-state-changed', (_menu, open) => {
                if (!open) { record.cancel?.cancel(); record.cancel = null; }
            });
            this._right.add_child(button);
        }
        this._appKey = null;
        this._refreshApps();
    }

    _configureChrome() {
        if (this._chromeAdded)
            Main.layoutManager.removeChrome(this._root);
        Main.layoutManager.addChrome(this._root, {
            affectsStruts: !this._preferences.get_boolean('auto-hide'),
            trackFullscreen: false,
        });
        this._chromeAdded = true;
        this._syncVisibility();
    }

    _syncBlur() {
        let enabled = this._preferences.get_boolean('blur');
        for (const layer of this._blurLayers) {
            if (layer.get_effect('elvora-background-blur')) layer.remove_effect_by_name('elvora-background-blur');
            if (!enabled) continue;
            try {
                layer.add_effect_with_name('elvora-background-blur',
                    new Shell.BlurEffect({mode: Shell.BlurMode.BACKGROUND, radius: 28, brightness: 1.0}));
            } catch (error) {
                enabled = false;
                console.warn('[Elvora Taskbar] Native blur unavailable: ' + error.message);
            }
        }
        if (!enabled)
            for (const layer of this._blurLayers) if (layer.get_effect('elvora-background-blur')) layer.remove_effect_by_name('elvora-background-blur');
        if (enabled) this._root.add_style_class_name('elvora-taskbar-blurred');
        else this._root.remove_style_class_name('elvora-taskbar-blurred');
        for (const layer of this._blurLayers) layer.visible = enabled;
    }

    _createMenu(button, kind, populate) {
        const menu = new PopupMenu.PopupMenu(button, 0.5, St.Side.BOTTOM);
        const record = {menu, kind, cancel: null};
        // PopupMenu.open() ignores empty menus. Seed a real item before the
        // first open, including when PopupMenuManager switches on hover.
        menu.addMenuItem(new PopupMenu.PopupMenuItem('Loading…', {reactive: false, can_focus: false}));
        menu.connect('open-state-changed', (_menu, open) => {
            if (open) populate(menu);
        });
        this._menus.push(record);
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        this._menuManager.addMenu(menu);
        return record;
    }

    _destroyMenus(kind = null) {
        const keep = [];
        for (const record of this._menus ?? []) {
            if (kind && kind !== record.kind) { keep.push(record); continue; }
            record.cancel?.cancel();
            record.cancel = null;
            record.menu.close(false);
            this._menuManager.removeMenu(record.menu);
            record.menu.destroy();
        }
        this._menus = keep;
    }

    _queueRefresh() {
        // AppFavorites emits synchronously. Do not destroy an activating menu
        // item or its source button from inside that item's click handler.
        if (this._refreshSource) return;
        this._refreshSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._refreshSource = 0;
            this._refreshApps();
            return GLib.SOURCE_REMOVE;
        });
    }

    _newWindow(app) {
        if (app.can_open_new_window())
            app.open_new_window(-1);
        else
            app.activate();
    }

    _appButton(app, content) {
        const button = this._button(app.get_name(), content, (_button, mouseButton) => {
            if (mouseButton === 3) openMenu();
            else if (mouseButton === 2) this._newWindow(app);
            else this._activate(app);
        });
        button.set_button_mask(St.ButtonMask.ONE | St.ButtonMask.TWO | St.ButtonMask.THREE);
        const record = this._createMenu(button, 'app', menu => this._populateAppMenu(menu, app));
        const openMenu = () => record.menu.toggle();
        button.connect('key-press-event', (_button, event) => {
            const key = event.get_key_symbol();
            if (key === Clutter.KEY_Menu ||
                (key === Clutter.KEY_F10 && (event.get_state() & Clutter.ModifierType.SHIFT_MASK))) {
                openMenu();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
        return button;
    }

    _windowPreview(window, app) {
        // The source is managed by Mutter, never reparent or modify it.
        const actor = window.get_compositor_private();
        if (actor?.mapped && !window.minimized) {
            const size = thumbnailSize(actor.width, actor.height);
            if (size) {
                const frame = new St.Bin({style_class: 'elvora-window-preview',
                    width: 108, height: 66, x_align: Clutter.ActorAlign.CENTER});
                frame.set_child(new Clutter.Clone({source: actor, width: size.width,
                    height: size.height, reactive: false, x_align: Clutter.ActorAlign.CENTER,
                    y_align: Clutter.ActorAlign.CENTER}));
                return frame;
            }
        }
        const frame = new St.Bin({style_class: 'elvora-window-preview', width: 108, height: 66});
        frame.set_child(app.create_icon_texture(32));
        return frame;
    }

    _populateAppMenu(menu, app) {
        menu.removeAll();
        const activeWorkspace = global.workspace_manager.get_active_workspace_index();
        const focused = global.display.focus_window;
        const windows = app.get_windows().filter(window => !window.is_skip_taskbar());
        const entries = windows.map(window => ({
            window, title: window.get_title() || app.get_name(),
            workspace: window.get_workspace()?.index() ?? activeWorkspace,
            focused: window === focused, minimized: window.minimized,
            sticky: window.is_on_all_workspaces(),
        }));
        const height = Main.layoutManager.primaryMonitor?.height ?? 720;
        const limit = Math.max(1, Math.min(5, Math.floor((height - 210) / 86)));
        const {visible, remaining} = windowMenuEntries(entries, activeWorkspace, limit);
        if (visible.length) {
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem('Open windows'));
            for (const entry of visible) {
                const item = new PopupMenu.PopupBaseMenuItem({style_class: 'elvora-window-menu-item'});
                item.add_child(this._windowPreview(entry.window, app));
                const text = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL,
                    y_align: Clutter.ActorAlign.CENTER, style_class: 'elvora-window-menu-label'});
                const title = entry.title.length > 38 ? entry.title.slice(0, 35) + '…' : entry.title;
                text.add_child(new St.Label({text: title, style_class: 'elvora-window-title'}));
                const details = [entry.sticky ? 'All workspaces' : 'Workspace ' + (entry.workspace + 1)];
                if (entry.minimized) details.push('Minimized');
                else if (entry.focused) details.push('Active');
                text.add_child(new St.Label({text: details.join(' · '), style_class: 'elvora-window-details'}));
                item.add_child(text);
                item.accessible_name = entry.title + ', ' + details.join(', ');
                item.connect('activate', () => {
                    if (app.get_windows().includes(entry.window)) Main.activateWindow(entry.window);
                });
                menu.addMenuItem(item);
            }
            if (remaining > 0)
                menu.addAction('More windows (' + remaining + ')', () => Main.overview.show(), 'view-more-symbolic');
            menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());
        }
        if (!windows.length || app.can_open_new_window())
            menu.addAction(windows.length ? 'New window' : 'Open app', () => this._newWindow(app),
                'window-new-symbolic');
        // Pin only installed desktop applications and respect policy lockdown.
        const id = app.get_id();
        if (app.get_app_info() && global.settings.is_writable('favorite-apps')) {
            const pinned = this._favorites.isFavorite(id);
            menu.addAction(pinned ? 'Unpin from taskbar' : 'Pin to taskbar', () => {
                if (this._favorites.isFavorite(id)) this._favorites.removeFavorite(id);
                else this._favorites.addFavorite(id);
            }, pinned ? 'list-remove-symbolic' : 'list-add-symbolic');
        }
        if (windows.some(window => window.can_close()))
            menu.addAction('Close all windows', () => {
                for (const window of app.get_windows())
                    if (!window.is_skip_taskbar() && window.can_close())
                        window.delete(global.get_current_time());
            }, 'window-close-symbolic');
    }

    _launch(file) {
        try {
            Gio.AppInfo.launch_default_for_uri(file.get_uri(),
                global.create_app_launch_context(0, -1));
        } catch (error) {
            Main.notify('Unable to open item', error.message);
        }
    }

    _populateFolder(record, dir, name) {
        record.cancel?.cancel();
        const cancel = new Gio.Cancellable();
        record.cancel = cancel;
        const menu = record.menu;
        menu.removeAll();
        const path = GLib.get_user_special_dir(dir);
        const home = Gio.File.new_for_path(GLib.get_home_dir());
        const folder = path ? Gio.File.new_for_path(path) : null;
        menu.addAction('Open ' + name, () => this._launch(folder ?? home), 'folder-open-symbolic');
        menu.addAction('Open Home', () => this._launch(home), 'user-home-symbolic');
        if (!folder) return;
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem('Folder items'));
        const status = new PopupMenu.PopupMenuItem('Loading…', {reactive: false, can_focus: false});
        menu.addMenuItem(status);
        const current = () => record.cancel === cancel && !cancel.is_cancelled();
        const finish = (items, message) => {
            if (!current()) return;
            status.destroy();
            if (!items.length)
                menu.addMenuItem(new PopupMenu.PopupMenuItem(message, {reactive: false, can_focus: false}));
            for (const info of items)
                menu.addAction(info.display.length > 48 ? info.display.slice(0, 45) + '…' : info.display,
                    () => this._launch(folder.get_child(info.name)),
                    info.directory ? 'folder-symbolic' : 'text-x-generic-symbolic');
        };
        folder.enumerate_children_async('standard::name,standard::display-name,standard::type,standard::is-hidden,time::modified',
            Gio.FileQueryInfoFlags.NOFOLLOW_SYMLINKS, GLib.PRIORITY_DEFAULT, cancel, (file, result) => {
                let enumerator;
                try { enumerator = file.enumerate_children_finish(result); }
                catch (_) { finish([], 'Folder unavailable'); return; }
                if (!current()) { enumerator.close_async(GLib.PRIORITY_DEFAULT, null, null); return; }
                enumerator.next_files_async(128, GLib.PRIORITY_DEFAULT, cancel, (source, res) => {
                    try {
                        const entries = source.next_files_finish(res).map(info => ({
                            name: info.get_name(), display: info.get_display_name(),
                            hidden: info.get_is_hidden(), directory: info.get_file_type() === Gio.FileType.DIRECTORY,
                            modified: Number(info.get_attribute_uint64('time::modified')),
                        }));
                        finish(folderEntries(entries), 'No visible items');
                    } catch (_) {
                        finish([], 'Folder unavailable');
                    } finally {
                        source.close_async(GLib.PRIORITY_DEFAULT, null, null);
                    }
                });
            });
    }

    _syncVisibility() {
        if (!this._root || !this._geometry || !this._bounds) return;
        const monitor = Main.layoutManager.primaryMonitor;
        const blocked = !monitor || this._overviewShowing || Main.overview.visible || Main.sessionMode.isLocked ||
            Main.sessionMode.isGreeter || global.display.get_monitor_in_fullscreen(monitor.index);
        if (blocked) {
            for (const {menu} of this._menus) menu.close(false);
            this._root.hide();
            this._holdUntil = 0;
            return;
        }
        const autoHide = this._preferences.get_boolean('auto-hide');
        const [x, y] = global.get_pointer();
        const rect = this._bounds;
        const inside = x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
        const edge = inside && y >= rect.y + rect.height - 4;
        const menuOpen = this._menus.some(({menu}) => menu.isOpen);
        const focus = global.stage.get_key_focus();
        const keyboardFocus = focus !== null && this._root.contains(focus);
        const now = GLib.get_monotonic_time() / 1000;
        if (edge || (inside && this._root.visible) || menuOpen || keyboardFocus)
            this._holdUntil = now + 500;
        const overlap = autoHide && global.workspace_manager.get_active_workspace().list_windows().some(window =>
            !window.minimized && window.showing_on_its_workspace() &&
            ![Meta.WindowType.DESKTOP, Meta.WindowType.DOCK].includes(window.get_window_type()) &&
            intersects(rect, window.get_frame_rect()));
        const show = visibility({blocked, autoHide, overlap, edge, menuOpen,
            held: now < this._holdUntil, keyboardFocus});
        if (show) this._root.show();
        else this._root.hide();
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
            this._destroyMenus('app');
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
                const button = this._appButton(app, content);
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
        this._bounds = {x: Math.round(monitor.x + (monitor.width - width) / 2),
            y: monitor.y + monitor.height - this._geometry.height, width, height: this._geometry.height};
        this._root.set_position(this._bounds.x, this._bounds.y);
        this._syncVisibility();
    }

    disable() {
        if (this._timer) { GLib.source_remove(this._timer); this._timer = 0; }
        if (this._refreshSource) { GLib.source_remove(this._refreshSource); this._refreshSource = 0; }
        for (const [object, id] of this._signals ?? []) object.disconnect(id);
        this._destroyMenus();
        if (this._root) {
            if (this._chromeAdded) Main.layoutManager.removeChrome(this._root);
            this._root.destroy();
        }
        this._signals = [];
        this._root = this._left = this._apps = this._right = null;
        this._appSystem = this._favorites = this._tracker = this._interface = null;
        this._geometry = this._appKey = this._appButtons = this._bounds = null;
        this._preferences = this._menuManager = null;
        this._blurLayers = [];
        this._chromeAdded = false;
    }
}
