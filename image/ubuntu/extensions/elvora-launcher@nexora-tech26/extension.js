import St from 'gi://St';
import Clutter from 'gi://Clutter';
import Shell from 'gi://Shell';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Meta from 'gi://Meta';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as DND from 'resource:///org/gnome/shell/ui/dnd.js';
import * as AppFavorites from 'resource:///org/gnome/shell/ui/appFavorites.js';

import {WindowPreviews} from './window-previews.js';
import {FolderPanel} from './folder-panel.js';
import {frameLane,subscribeFrameLanes,registerPreviewCloser} from '../elvora-panel-layout@nexora-tech26/frame-state.mjs';
import {verticalGeometry,verticalBounds,geometry, selectApps, selectPagedApps, intersects, visibility, folderEntries, windowMenuEntries, thumbnailSize, reorderFavorites, favoriteStep, dropTarget, iconScale, APPEARANCE, themePalette, blurAllowed, surfaceStyle, panelPalette, shouldInspectWindows, islandVisibility, chooseMonitor, dockBounds} from './taskbar-model.js';

export default class ElvoraTaskbar extends Extension {
    enable() {
        this._signals = [];
        this._vertical=false;
        this._lane=null;
        this._laneUnsubscribe=subscribeFrameLanes(()=>{this._pendingRebuild=true;this._queueRefresh();});
        this._menus = [];
        this._previews = new WindowPreviews(this);
        this._folderPanel=new FolderPanel(this);
        this._unregisterPreview=registerPreviewCloser(()=>{this._previews?.close();this._folderPanel?.close();});
        this._focusAfterRefresh=null;
        this._blurLayers = [];
        this._holdUntil = 0;
        this._overviewShowing = Main.overview.visible;
        this._dragging = false;
        this._pendingRebuild = false;
        this._disabling = false;
        this._targetVisible = null;
        this._nativeDashReady = false;
        this._layoutHealthy = false;
        this._nativeDash = null;
        this._nativeDashSignal = 0;
        this._themeSource = 0;
        this._blurEnabled = false;
        this._palette = null;
        this._preferences = this.getSettings();
        this._appSystem = Shell.AppSystem.get_default();
        this._favorites = AppFavorites.getAppFavorites();
        this._tracker = Shell.WindowTracker.get_default();
        this._interface = new Gio.Settings({schema_id: 'org.gnome.desktop.interface'});
        this._a11y = new Gio.Settings({schema_id: 'org.gnome.desktop.a11y.interface'});
        // A non-interactive, invisible probe reads the real Shell popup theme, never
        // the taskbar's own inline tint. This avoids palette feedback on reload.
        this._themeProbe = new St.Widget({style_class: 'popup-menu-content',
            reactive: false, opacity: 0, width: 1, height: 1});
        Main.uiGroup.add_child(this._themeProbe);
        this._connect(St.ThemeContext.get_for_stage(global.stage), 'changed', () => this._queueTheme());
        this._connect(this._a11y, 'changed::high-contrast', () => this._queueTheme());
        try {
            const source = Gio.SettingsSchemaSource.new_from_directory(
                '/usr/share/gnome-shell/extensions/openbar@neuromorph/schemas',
                Gio.SettingsSchemaSource.get_default(), true);
            const schema = source.lookup('org.gnome.shell.extensions.openbar', true);
            this._openbar = schema ? new Gio.Settings({settings_schema: schema}) : null;
        } catch (_) {
            this._openbar = null; // native Shell and taskbar still work without OpenBar
        }
        this._root = new St.BoxLayout({style_class: 'elvora-taskbar', reactive: false, visible: false});
        if (!this._motionEnabled()) this._root.add_style_class_name('elvora-reduced-motion');
        this._left = this._island();
        this._apps = this._island();
        this._right = this._island();
        this._apps.reactive = true;
        this._apps.connect('scroll-event',(_actor,event)=>{
            if(!this._vertical||!this._appPages||this._appPages<2)return Clutter.EVENT_PROPAGATE;
            const d=event.get_scroll_direction();
            let step=d===Clutter.ScrollDirection.UP?-1:d===Clutter.ScrollDirection.DOWN?1:0;
            if(d===Clutter.ScrollDirection.SMOOTH){
                const [,dy]=event.get_scroll_delta();this._appScroll=(this._appScroll??0)+dy;
                if(Math.abs(this._appScroll)<1)return Clutter.EVENT_STOP;
                step=Math.sign(this._appScroll);this._appScroll=0;
            }
            if(step){this._appPage=Math.max(0,Math.min(this._appPages-1,(this._appPage??this._selectedAppPage??0)+step));this._queueRefresh();}
            return Clutter.EVENT_STOP;
        });
        this._apps._delegate = {
            handleDragOver: (source, _actor, x, y) => this._dragOver(source, this._vertical?y:x),
            acceptDrop: (source, _actor, x, y) => this._drop(source, this._vertical?y:x),
        };

        this._menuManager = new PopupMenu.PopupMenuManager(this._root);
        this._configureChrome();
        this._root.connect('key-press-event', (_root, event) => this._keyboardNavigate(event));
        try {
            Main.wm.addKeybinding('focus-taskbar', this._preferences, Meta.KeyBindingFlags.NONE,
                Shell.ActionMode.NORMAL | Shell.ActionMode.OVERVIEW, () => this._focusTaskbar());
            this._focusBinding = true;
        } catch (error) {
            console.warn('[Elvora Taskbar] Keyboard shortcut unavailable: ' + error.message);
        }
        this._connect(Main.layoutManager, 'monitors-changed', () => this._rebuild());
        this._connect(Main.overview, 'showing', () => { this._previews.close(); this._folderPanel?.close(); this._overviewShowing = true; this._syncVisibility(); });
        this._connect(Main.overview, 'hidden', () => { this._overviewShowing = false; this._position(); });
        this._connect(this._appSystem, 'app-state-changed', () => this._queueRefresh());
        this._connect(this._favorites, 'changed', () => this._queueRefresh());
        this._connect(global.settings, 'writable-changed::favorite-apps', () => this._queueRefresh());
        this._connect(this._appSystem, 'installed-changed', () => this._queueRefresh());
        this._connect(this._tracker, 'notify::focus-app', () => {this._appPage=null;this._queueRefresh();});
        this._connect(this._interface, 'changed::color-scheme', () => this._queueTheme());
        this._connect(this._interface, 'changed::icon-theme', () => this._rebuild());
        this._connect(Main.sessionMode, 'updated', () => this._syncVisibility());
        this._connect(this._preferences, 'changed::auto-hide', () => this._configureChrome());
        this._connect(this._preferences, 'changed::blur', () => this._syncBlur());
        this._connect(this._preferences, 'changed::blur-strength', () => this._syncBlur());
        this._connect(this._preferences, 'changed::opacity', () => this._applyAppearance());
        for (const key of ['icon-size', 'icon-spacing', 'island-spacing', 'corner-radius',
            'monitor', 'alignment', 'show-launcher', 'show-apps', 'show-folders'])
            this._connect(this._preferences, 'changed::' + key, () => this._rebuild());
        for (const [settings, key] of [[this._preferences, 'hover-zoom'],
            [this._preferences, 'animations'], [this._interface, 'enable-animations']])
            this._connect(settings, 'changed::' + key, () => this._syncMotionSettings());

        this._updateTheme();
        this._queueTheme();
        this._rebuild();
        this._timer = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 150, () => {
            this._syncVisibility();
            return GLib.SOURCE_CONTINUE;
        });
        // Do not remove the native launchers until our replacement is initialized.
        this._nativeDashReady = true;
        this._syncNativeDash();
    }

    _releaseNativeDash() {
        const dash = this._nativeDash;
        const signal = this._nativeDashSignal;
        const wasVisible = this._nativeDashWasVisible;
        this._nativeDash = null;
        this._nativeDashSignal = 0;
        this._nativeDashWasVisible = false;
        if (!dash) return;
        try {
            if (signal) dash.disconnect(signal);
            if (wasVisible) dash.show();
        } catch (error) {
            console.warn('[Elvora Taskbar] Native dash already unavailable: ' + error.message);
        }
    }

    _syncNativeDash() {
        const mode = Main.sessionMode;
        const monitor = this._monitor;
        const ready = this._nativeDashReady && this._layoutHealthy && this._root && this._geometry && this._bounds &&
            monitor && Main.layoutManager.monitors.some(m => m.index === monitor.index) &&
            !mode.isLocked && !mode.isGreeter && !this._disabling;
        const dash = ready ? Main.overview.dash : null;
        if (dash === this._nativeDash) return;
        this._releaseNativeDash();
        if (!dash) return;
        try {
            this._nativeDash = dash;
            this._nativeDashWasVisible = dash.visible;
            this._nativeDashSignal = dash.connect('notify::visible', () => {
                if (this._nativeDash === dash && dash.visible) dash.hide();
            });
            dash.hide();
        } catch (error) {
            this._releaseNativeDash();
            console.warn('[Elvora Taskbar] Keeping the native dash: ' + error.message);
        }
    }

    _focusButtons() {
        return [this._left, this._apps, this._right]
            .filter(island => island?.get_parent()?.visible)
            .flatMap(island => island.get_children().filter(button => button.visible && button.can_focus));
    }

    _focusTaskbar() {
        const monitor = this._monitor;
        if (!this._layoutHealthy || !monitor || !this._bounds ||
            Main.sessionMode.isLocked || Main.sessionMode.isGreeter ||
            !Main.layoutManager.monitors.some(m => m.index === monitor.index) ||
            (!Main.overview.visible && global.display.get_monitor_in_fullscreen(monitor.index))) return;
        this._holdUntil = GLib.get_monotonic_time() / 1000 + 1000;
        this._setVisible(true, true);
        this._focusButtons()[0]?.grab_key_focus();
    }

    _keyboardNavigate(event) {
        const key = event.get_key_symbol();
        const buttons = this._focusButtons();
        if (!buttons.length) return Clutter.EVENT_PROPAGATE;
        const current = buttons.indexOf(global.stage.get_key_focus());
        const modifiers=event.get_state();
        const previous=this._vertical?Clutter.KEY_Up:Clutter.KEY_Left;
        const following=this._vertical?Clutter.KEY_Down:Clutter.KEY_Right;
        if(modifiers&Clutter.ModifierType.CONTROL_MASK){
            if(key!==previous&&key!==following)return Clutter.EVENT_PROPAGATE;
            const id=buttons[current]?._elvoraAppId;
            if(id)this._stepFavorite(id,key===previous?-1:1,true);
            return Clutter.EVENT_STOP;
        }
        if (key === Clutter.KEY_Escape) {
            global.stage.set_key_focus(null);
            this._holdUntil = 0;
            this._syncVisibility();
            return Clutter.EVENT_STOP;
        }
        let next;
        if (key === Clutter.KEY_Home) next = 0;
        else if (key === Clutter.KEY_End) next = buttons.length - 1;
        else if (key === Clutter.KEY_Left || key === Clutter.KEY_Right || key === Clutter.KEY_Up || key === Clutter.KEY_Down || key === Clutter.KEY_Tab || key === Clutter.KEY_ISO_Left_Tab) {
            const backward = key === Clutter.KEY_Left || key === Clutter.KEY_Up || key === Clutter.KEY_ISO_Left_Tab ||
                (key === Clutter.KEY_Tab && (event.get_state() & Clutter.ModifierType.SHIFT_MASK));
            next = current < 0 ? (backward ? buttons.length - 1 : 0) :
                (current + (backward ? -1 : 1) + buttons.length) % buttons.length;
        } else return Clutter.EVENT_PROPAGATE;
        buttons[next].grab_key_focus();
        return Clutter.EVENT_STOP;
    }

    _stepFavorite(id,direction,restoreFocus=false){
        if(this._dragging||!global.settings.is_writable('favorite-apps'))return false;
        const before=global.settings.get_strv('favorite-apps');
        const shown=[...(this._appButtons?.keys()??[])];
        const next=favoriteStep(before,shown,id,direction);
        if(next.every((item,i)=>item===before[i]))return false;
        this._previews?.close();
        if(restoreFocus)this._focusAfterRefresh=id;
        const ok=global.settings.set_strv('favorite-apps',next);
        if(!ok)this._focusAfterRefresh=null;
        return ok;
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
        const island = new St.BoxLayout({style_class: 'popup-menu-content elvora-taskbar-island',
            x_expand: true, y_expand: true, y_align: Clutter.ActorAlign.FILL});
        wrapper.add_child(island);
        this._root.add_child(wrapper);
        return island;
    }

    _button(name, icon, action, zoomActor = icon) {
        const size = this._geometry.button;
        const button = new St.Button({
            style_class: this._vertical ? 'elvora-taskbar-button' : 'button elvora-taskbar-button',
            accessible_name: name, reactive: true, can_focus: true,
            width: size, height: size,
        });
        button.set_style(this._vertical ? "padding: 0;" : `border-radius: ${this._geometry.buttonRadius}px;`);
        button.set_child(icon);
        button.connect('clicked', action);
        button.connect('key-press-event', (_button, event) => this._keyboardNavigate(event));
        zoomActor.set_pivot_point(0.5, 0.5);
        button._elvoraZoomActor = zoomActor;
        button.connect('notify::hover', () => this._updateIconMotion(button));
        button.connect('notify::pressed', () => this._updateIconMotion(button));
        return button;
    }

    _symbolic(name, icon, action) {
        return this._button(name, new St.Icon({
            icon_name: icon, icon_size: Math.round(Math.max(16, this._geometry.icon * 0.8) /
                (this._vertical ? St.ThemeContext.get_for_stage(global.stage).scale_factor : 1)),
        }), action);
    }

    _queueTheme() {
        if (this._disabling || this._themeSource) return;
        // Let MeowterialYou and OpenBar finish applying their styles first.
        this._themeSource = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 200, () => {
            this._themeSource = 0;
            if (!this._disabling) this._updateTheme();
            return GLib.SOURCE_REMOVE;
        });
    }

    _updateTheme() {
        const dark = this._interface.get_string('color-scheme') === 'prefer-dark';
        const highContrast = this._a11y.get_boolean('high-contrast');
        let background, foreground;
        try {
            const node = this._themeProbe.get_theme_node();
            background = node.get_background_color();
            foreground = node.get_foreground_color();
        } catch (_) {
            // Use contrast-safe neutral defaults if the Shell theme is not ready.
        }
        this._palette = themePalette(background, foreground, dark, highContrast);
        const contrastChanged = this._highContrast !== highContrast;
        this._highContrast = highContrast;
        if (dark) this._root.remove_style_class_name('elvora-taskbar-light');
        else this._root.add_style_class_name('elvora-taskbar-light');
        if (contrastChanged) this._syncBlur();
        else this._applyAppearance();
        this._syncPanelPalette(dark);
    }

    _syncPanelPalette(dark) {
        const settings = this._openbar;
        if (!settings || this._highContrast || !this._palette.sampled ||
            global.settings.get_boolean('disable-user-extensions') ||
            global.settings.get_strv('disabled-extensions').includes('openbar@neuromorph') ||
            !global.settings.get_strv('enabled-extensions').includes('openbar@neuromorph') ||
            !['Floating', 'Trilands'].includes(settings.get_string('bartype'))) return;
        try {
            let changed = false;
            for (const [key, value] of Object.entries(panelPalette(this._palette, dark))) {
                if (!settings.settings_schema.has_key(key) || !settings.is_writable(key)) continue;
                // Numeric comparison avoids reload loops due to differing decimal formatting.
                const current = settings.get_strv(key);
                if (current.length === value.length && current.every((v, i) => Math.abs(Number(v) - Number(value[i])) < 0.00005)) continue;
                changed = settings.set_strv(key, value) || changed;
            }
            if (changed && settings.settings_schema.has_key('trigger-reload') && settings.is_writable('trigger-reload'))
                settings.set_boolean('trigger-reload', !settings.get_boolean('trigger-reload'));
        } catch (error) {
            console.warn('[Elvora Taskbar] Panel theme sync unavailable: ' + error.message);
        }
    }

    _appearanceValues() {
        return Object.fromEntries(APPEARANCE.map(({key}) => [key, this._preferences.get_int(key)]));
    }

    _applyAppearance() {
        if (!this._geometry) return;
        // Keep the theme's color but lower only the surface opacity, not its icons.
        const style = surfaceStyle(this._geometry, this._appearanceValues(),
            this._palette ?? themePalette(null, null), this._blurEnabled, this._highContrast);
        for (const island of [this._left, this._apps, this._right])
            island.set_style(this._vertical?`spacing: ${this._geometry.gap / St.ThemeContext.get_for_stage(global.stage).scale_factor}px; padding: 0; border: 0; background-color: transparent; box-shadow: none;`:style);
        const inset = this._geometry.blurInset;
        for (const layer of this._blurLayers) {
            layer.margin_top = layer.margin_bottom = layer.margin_left = layer.margin_right = inset;
        }
    }

    _selectedMonitor() {
        return chooseMonitor(Main.layoutManager.monitors, Main.layoutManager.primaryMonitor,
            this._preferences.get_int('monitor'));
    }

    _islandVisibility() {
        return islandVisibility({
            launcher: this._preferences.get_boolean('show-launcher'),
            apps: this._preferences.get_boolean('show-apps'),
            folders: this._preferences.get_boolean('show-folders'),
        });
    }

    _rebuild() {
        if (this._dragging) { this._pendingRebuild = true; return; }
        this._previews?.close();
        try {
            this._rebuildLayout();
            this._layoutHealthy = Boolean(this._bounds);
            this._syncVisibility();
        } catch (error) {
            // A broken app icon or actor must not leave the user without a launcher.
            this._layoutHealthy = false;
            this._bounds = null;
            this._releaseNativeDash();
            this._setVisible(false, true);
            console.error('[Elvora Taskbar] Native launcher restored after layout failure: ' + error.message);
        }
    }

    _rebuildLayout() {
        const monitor = this._selectedMonitor();
        this._monitor = monitor;
        if (!monitor) { this._bounds = null; this._setVisible(false, true); this._syncNativeDash(); return; }
        this._lane=frameLane(monitor);
        this._shown = this._islandVisibility();
        if(this._lane?.startReady)this._shown.launcher=false;
        for (const [island, visible] of [[this._left, this._shown.launcher],
            [this._apps, this._shown.apps], [this._right, this._shown.folders]])
            island.get_parent().visible = visible;
        let vertical=verticalGeometry(this._lane,this._appearanceValues(),this._shown);
        if(this._lane&&(!vertical||vertical.capacity<4)&&this._shown.folders&&this._shown.apps){
            // Preserve a usable icon rail on compact monitors; folders remain
            // searchable from Start and available in Files.
            this._shown.folders=false;this._right.get_parent().visible=false;
            vertical=verticalGeometry(this._lane,this._appearanceValues(),this._shown);
        }
        if(this._lane&&!vertical){
            this._bounds=null;this._layoutHealthy=false;this._setVisible(false,true);this._releaseNativeDash();return;
        }
        const changed=this._vertical!==Boolean(vertical);
        this._vertical=Boolean(vertical);
        this._geometry=vertical??geometry(monitor.width,this._appearanceValues(),this._shown);
        const orientation=this._vertical?Clutter.Orientation.VERTICAL:Clutter.Orientation.HORIZONTAL;
        this._root.orientation=orientation;
        for(const island of [this._left,this._apps,this._right]){
            island.orientation=orientation;
            if(this._vertical)island.remove_style_class_name('popup-menu-content');
            else island.add_style_class_name('popup-menu-content');
        }
        if(this._vertical)this._root.add_style_class_name('elvora-taskbar-vertical');
        else this._root.remove_style_class_name('elvora-taskbar-vertical');
        const {islandGap,height}=this._geometry;
        this._root.set_style(`spacing: ${this._vertical ? islandGap / St.ThemeContext.get_for_stage(global.stage).scale_factor : islandGap}px; padding-bottom: ${this._vertical?0:10}px;`);
        this._root.set_width(this._vertical?this._geometry.width:-1);
        this._root.clip_to_allocation=this._vertical;
        this._root.set_height(this._vertical?-1:height);
        if(changed){this._configureChrome();this._syncBlur();}
        this._applyAppearance();
        this._destroyMenus();
        this._left.destroy_all_children();
        this._right.destroy_all_children();
        const launcher = this._symbolic('Open applications', 'elvora-menu-symbolic',
            (_button, mouseButton) => {
                if (mouseButton === 3) launcherMenu.menu.toggle();
                else if (Main.overview.visible && this._nativeDash?.showAppsButton?.checked) Main.overview.hide();
                else Main.overview.showApps();
            });
        launcher.set_button_mask(St.ButtonMask.ONE | St.ButtonMask.THREE);
        const launcherMenu = this._createMenu(launcher, 'launcher', menu => {
            menu.removeAll();
            menu.addAction('Open applications', () => Main.overview.showApps(), 'view-app-grid-symbolic');
            menu.addAction('Taskbar settings', () => this.openPreferences(), 'preferences-system-symbolic');
        });
        launcher.connect('key-press-event', (_button, event) => {
            const key = event.get_key_symbol();
            if (key === Clutter.KEY_Menu ||
                (key === Clutter.KEY_F10 && (event.get_state() & Clutter.ModifierType.SHIFT_MASK))) {
                launcherMenu.menu.toggle();
                return Clutter.EVENT_STOP;
            }
            return Clutter.EVENT_PROPAGATE;
        });
        this._left.add_child(launcher);
        for (const [label, icon, dir] of [
            ['Downloads', 'folder-download-symbolic', GLib.UserDirectory.DIRECTORY_DOWNLOAD],
            ['Pictures', 'folder-pictures-symbolic', GLib.UserDirectory.DIRECTORY_PICTURES],
            ['Documents', 'folder-documents-symbolic', GLib.UserDirectory.DIRECTORY_DOCUMENTS],
        ]) {
            const button = this._symbolic(label, icon, () => {if(!this._folderPanel.toggle(button,dir,label))record.menu.toggle();});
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
            affectsStruts: !this._vertical && !this._preferences.get_boolean('auto-hide'),
            trackFullscreen: false,
        });
        this._chromeAdded = true;
        this._syncVisibility();
    }

    _syncBlur() {
        const radius = this._preferences.get_int('blur-strength');
        let enabled = !this._vertical && blurAllowed(this._preferences.get_boolean('blur'), radius, this._highContrast);
        for (const layer of this._blurLayers) {
            if (layer.get_effect('elvora-background-blur')) layer.remove_effect_by_name('elvora-background-blur');
            if (!enabled) continue;
            try {
                layer.add_effect_with_name('elvora-background-blur',
                    new Shell.BlurEffect({mode: Shell.BlurMode.BACKGROUND, radius, brightness: 1.0}));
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
        this._blurEnabled = enabled;
        this._applyAppearance();
    }

    _createMenu(button, kind, populate) {
        const menu = new PopupMenu.PopupMenu(button, 0.5, this._vertical?St.Side.LEFT:St.Side.BOTTOM);
        menu.box.add_style_class_name('elvora-taskbar-menu');
        const record = {menu, kind, cancel: null};
        // PopupMenu.open() ignores empty menus. Seed a real item before the
        // first open, including when PopupMenuManager switches on hover.
        menu.addMenuItem(new PopupMenu.PopupMenuItem('Loading…', {reactive: false, can_focus: false}));
        menu.connect('open-state-changed', (_menu, open) => {
            if (open) {
                this._previews?.close();
                this._folderPanel?.close();
                populate(menu);
                // Animate only our menu content, leaving native popup positioning intact.
                const content = menu.box;
                content.remove_all_transitions();
                content.set_pivot_point(0.5, 1);
                if (this._motionEnabled()) {
                    content.set_scale(0.96, 0.96);
                    content.translation_y = 6;
                    content.ease({scale_x: 1, scale_y: 1, translation_y: 0,
                        duration: 230, mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
                } else {
                    content.set_scale(1, 1);
                    content.translation_y = 0;
                }
            } else {
                menu.box.remove_all_transitions();
                menu.box.set_scale(1, 1);
                menu.box.translation_y = 0;
            }
        });
        this._menus.push(record);
        Main.uiGroup.add_child(menu.actor);
        menu.actor.hide();
        this._menuManager.addMenu(menu);
        return record;
    }

    _destroyMenus(kind = null) {
        if(!kind||kind==='folder')this._folderPanel?.close();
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

    _motionEnabled() {
        return this._preferences.get_boolean('animations') && this._interface.get_boolean('enable-animations');
    }

    _updateIconMotion(button) {
        const actor = button._elvoraZoomActor;
        if (!actor || this._disabling) return;
        const motion = this._motionEnabled();
        const scale = iconScale({enabled: this._preferences.get_boolean('hover-zoom'),
            motion, hovered: button.hover, pressed: button.pressed, dragging: this._dragging});
        actor.remove_all_transitions();
        if (motion)
            actor.ease({scale_x: scale, scale_y: scale, duration: button.pressed ? 100 : 210,
                mode: button.pressed ? Clutter.AnimationMode.EASE_OUT_QUAD : Clutter.AnimationMode.EASE_OUT_BACK});
        else
            actor.set_scale(scale, scale);
    }

    _syncMotionSettings() {
        if (this._motionEnabled()) this._root.remove_style_class_name('elvora-reduced-motion');
        else this._root.add_style_class_name('elvora-reduced-motion');
        for (const island of [this._left, this._apps, this._right])
            for (const button of island.get_children()) this._updateIconMotion(button);
        if (!this._motionEnabled()) {
            this._previews?.close();
            this._folderPanel?.close();
            for (const {menu} of this._menus ?? []) {
                menu.box.remove_all_transitions();
                menu.box.set_scale(1, 1);
                menu.box.translation_y = 0;
            }
            if (this._targetVisible !== null) this._setVisible(this._targetVisible, true);
        }
    }

    _setVisible(show, immediate = false) {
        if (!this._root) return;
        if(!show)this._previews?.close();
        const root = this._root;
        if (this._targetVisible === show && (!immediate ||
            (root.visible === show && root.opacity === 255 && root.translation_y === 0))) return;
        this._targetVisible = show;
        root.remove_all_transitions();
        if (this._vertical || immediate || !this._motionEnabled() || !this._preferences.get_boolean('auto-hide')) {
            root.opacity = 255;
            root.translation_y = 0;
            root.visible = show;
            return;
        }
        if (show) {
            if (!root.visible) { root.opacity = 0; root.translation_y = 16; }
            root.show();
            root.ease({opacity: 255, translation_y: 0, duration: 260,
                mode: Clutter.AnimationMode.EASE_OUT_CUBIC});
        } else if (root.visible) {
            root.ease({opacity: 0, translation_y: 16, duration: 180,
                mode: Clutter.AnimationMode.EASE_IN_QUAD,
                onComplete: () => { if (this._root === root && !this._targetVisible) root.hide(); }});
        }
    }

    _clearDropMarker() {
        if (this._dropMarker) {
            this._dropMarker.button.remove_style_class_name('elvora-drop-before');
            this._dropMarker.button.remove_style_class_name('elvora-drop-after');
            this._dropMarker = null;
        }
    }

    _canReorder(source) {
        return !this._disabling && source?.elvoraTaskbar === this &&
            this._dragging && global.settings.is_writable('favorite-apps') &&
            this._favorites.isFavorite(source.elvoraId);
    }

    _dropPosition(source, x) {
        const slots = [];
        for (const [id, button] of this._appButtons ?? []) {
            if (this._favorites.isFavorite(id))
                slots.push({id, center: this._vertical?button.y+button.height/2:button.x+button.width/2});
        }
        return dropTarget(slots, source.elvoraId, x);
    }

    _dragOver(source, x) {
        if (!this._canReorder(source)) {
            this._clearDropMarker();
            return DND.DragMotionResult.NO_DROP;
        }
        const target = this._dropPosition(source, x);
        this._clearDropMarker();
        if (!target) return DND.DragMotionResult.NO_DROP;
        const button = this._appButtons.get(target.id);
        button.add_style_class_name(target.after ? 'elvora-drop-after' : 'elvora-drop-before');
        this._dropMarker = {button};
        return DND.DragMotionResult.MOVE_DROP;
    }

    _drop(source, x) {
        if (!this._canReorder(source)) return false;
        const target = this._dropPosition(source, x);
        this._clearDropMarker();
        if (!target) return false;
        // Write the same GSettings key used by GNOME favorites. Keep hidden
        // or temporarily unavailable desktop IDs in their existing order.
        const before = global.settings.get_strv('favorite-apps');
        const next = reorderFavorites(before, source.elvoraId, target.id, target.after);
        if (next.every((id, i) => id === before[i])) return false;
        return global.settings.set_strv('favorite-apps', next);
    }

    _attachDrag(button, app) {
        button._delegate = {
            elvoraTaskbar: this,
            elvoraId: app.get_id(),
            getDragActor: () => app.create_icon_texture(this._geometry.icon + 10),
            getDragActorSource: () => button._elvoraZoomActor,
        };
        const draggable = DND.makeDraggable(button);
        draggable.connect('drag-begin', () => {
            if (this._disabling) return;
            this._previews?.close();
            this._dragging = true;
            button.fake_release();
            this._updateIconMotion(button);
            for (const {menu} of this._menus) if (menu.isOpen) menu.close(false);
            this._dragMonitor = {dragMotion: event => {
                if (!event.targetActor || !this._apps.contains(event.targetActor))
                    this._clearDropMarker();
                return DND.DragMotionResult.CONTINUE;
            }};
            DND.addDragMonitor(this._dragMonitor);
        });
        draggable.connect('drag-cancelled', () => this._clearDropMarker());
        draggable.connect('drag-end', () => {
            button._elvoraSuppressClickUntil = GLib.get_monotonic_time() / 1000 + 100;
            this._endDrag();
            if (!this._disabling) this._updateIconMotion(button);
        });
    }

    _endDrag() {
        this._clearDropMarker();
        if (this._dragMonitor) {
            DND.removeDragMonitor(this._dragMonitor);
            this._dragMonitor = null;
        }
        this._dragging = false;
        this._holdUntil = GLib.get_monotonic_time() / 1000 + 500;
        if (!this._disabling) this._queueRefresh();
    }

    _queueRefresh() {
        // AppFavorites emits synchronously. Do not destroy an activating menu
        // item or its source button from inside that item's click handler.
        if (this._dragging || this._refreshSource || this._disabling) return;
        this._refreshSource = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._refreshSource = 0;
            if (this._pendingRebuild) {
                this._pendingRebuild = false;
                this._rebuild();
            } else this._refreshApps();
            return GLib.SOURCE_REMOVE;
        });
    }

    _newWindow(app) {
        if (app.can_open_new_window())
            app.open_new_window(-1);
        else
            app.activate();
    }

    _appButton(app, content, zoomActor) {
        const button = this._button(app.get_name(), content, (_button, mouseButton) => {
            if (this._dragging || (button._elvoraSuppressClickUntil ?? 0) > GLib.get_monotonic_time() / 1000) return;
            if (mouseButton === 3) openMenu();
            else if (mouseButton === 2) {this._previews.close();this._newWindow(app);}
            else {
                const grouped=app.get_windows().filter(w=>!w.is_skip_taskbar()).length>1;
                if(!grouped||!this._previews.open(button,app,true)){this._previews.close();this._activate(app);}
            }
        }, zoomActor);
        button._elvoraAppId=app.get_id();
        button.connect('notify::hover',()=>this._previews?.hover(button,app));
        button.connect('destroy',()=>{
            if(this._previews?.anchor===button||this._previews?._pending===button)this._previews.close();
        });
        button.set_button_mask(St.ButtonMask.ONE | St.ButtonMask.TWO | St.ButtonMask.THREE);
        const record = this._createMenu(button, 'app', menu => this._populateAppMenu(menu, app));
        const openMenu = () => record.menu.toggle();
        button.connect('key-press-event', (_button, event) => {
            const key = event.get_key_symbol();
            if(key===Clutter.KEY_F6&&this._previews.open(button,app,true))return Clutter.EVENT_STOP;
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
        const height = this._monitor?.height ?? 720;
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
            if (pinned) {
                const shown = this._favorites.getFavorites().map(favorite => favorite.get_id());
                const index = shown.indexOf(id);
                const move = (target, after) => {
                    if (!global.settings.is_writable('favorite-apps')) return;
                    const order = global.settings.get_strv('favorite-apps');
                    global.settings.set_strv('favorite-apps', reorderFavorites(order, id, target, after));
                };
                if (index > 0)
                    menu.addAction(this._vertical?'Move up':'Move left', () => move(shown[index - 1], false), this._vertical?'go-up-symbolic':'go-previous-symbolic');
                if (index >= 0 && index < shown.length - 1)
                    menu.addAction(this._vertical?'Move down':'Move right', () => move(shown[index + 1], true), this._vertical?'go-down-symbolic':'go-next-symbolic');
            }
        }
        if (!this._shown.launcher)
            menu.addAction('Taskbar settings', () => this.openPreferences(), 'preferences-system-symbolic');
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
        if (!this._shown.launcher)
            menu.addAction('Taskbar settings', () => this.openPreferences(), 'preferences-system-symbolic');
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
        this._syncNativeDash();
        if (!this._layoutHealthy || !this._root || !this._geometry || !this._bounds) return;
        const monitor = this._monitor;
        const valid = monitor && Main.layoutManager.monitors.some(m => m.index === monitor.index &&
            m.x === monitor.x && m.y === monitor.y && m.width === monitor.width && m.height === monitor.height);
        const overview = this._overviewShowing || Main.overview.visible;
        const blocked = !valid || Main.sessionMode.isLocked ||
            Main.sessionMode.isGreeter || (!overview && global.display.get_monitor_in_fullscreen(monitor.index));
        if (blocked) {
            this._previews?.close();
            this._folderPanel?.close();
            for (const {menu} of this._menus) if (menu.isOpen) menu.close(false);
            this._setVisible(false, true);
            this._holdUntil = 0;
            return;
        }
        if (overview) {
            this._setVisible(true, true);
            return;
        }
        const autoHide = !this._vertical && this._preferences.get_boolean('auto-hide');
        const [x, y] = global.get_pointer();
        const rect = this._bounds;
        const inside = x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
        const edge = inside && y >= rect.y + rect.height - 4;
        const menuOpen = Boolean(this._previews?.actor||this._folderPanel?.actor)||this._menus.some(({menu}) => menu.isOpen);
        const focus = global.stage.get_key_focus();
        const keyboardFocus = focus !== null && this._root.contains(focus);
        const now = GLib.get_monotonic_time() / 1000;
        if (edge || (inside && this._targetVisible) || menuOpen || keyboardFocus || this._dragging)
            this._holdUntil = now + 500;
        const held = this._dragging || now < this._holdUntil;
        const inspect = shouldInspectWindows({autoHide, edge, menuOpen, held, keyboardFocus});
        const overlap = inspect && global.workspace_manager.get_active_workspace().list_windows().some(window =>
            !window.minimized && window.showing_on_its_workspace() &&
            ![Meta.WindowType.DESKTOP, Meta.WindowType.DOCK].includes(window.get_window_type()) &&
            intersects(rect, window.get_frame_rect()));
        const show = visibility({blocked, autoHide, overlap, edge, menuOpen,
            held, keyboardFocus});
        this._setVisible(show);
    }

    _activate(app) {
        if (this._overviewShowing || Main.overview.visible) {
            app.activate();
            Main.overview.hide();
            return;
        }
        const window = global.display.focus_window;
        if (this._tracker.focus_app?.get_id() === app.get_id() && window &&
            this._tracker.get_window_app(window)?.get_id() === app.get_id() && window.can_minimize()) {
            window.minimize();
        } else {
            app.activate();
        }
    }

    _refreshApps() {
        if (!this._geometry || this._dragging) return;
        const favorites = this._favorites.getFavorites();
        const running = this._appSystem.get_running();
        const byId = new Map([...favorites, ...running].map(app => [app.get_id(), app]));
        const focused = this._tracker.focus_app?.get_id();
        const runningIds = new Set(running.map(app => app.get_id()));
        const selection = this._shown.apps ? (this._vertical?
            selectPagedApps(favorites.map(app=>app.get_id()),[...runningIds],focused,this._geometry.capacity,this._appPage):
            selectApps(favorites.map(app=>app.get_id()),[...runningIds],focused,this._geometry.capacity)) : {ids:[],overflow:false};
        this._selectedAppPage=selection.page??0;this._appPages=selection.pages??1;
        const key = JSON.stringify([selection, favorites.map(app => app.get_id()), global.settings.is_writable('favorite-apps')]);
        if (this._appKey !== key) {
            this._appKey = key;
            this._previews?.close();
            const oldFocus=global.stage.get_key_focus();
            const restore=this._focusAfterRefresh??oldFocus?._elvoraAppId;
            this._focusAfterRefresh=null;
            this._destroyMenus('app');
            this._apps.destroy_all_children();
            this._appButtons = new Map();
            for (const id of selection.ids) {
                const app = byId.get(id);
                const content = new St.BoxLayout({orientation: Clutter.Orientation.VERTICAL, x_align: Clutter.ActorAlign.CENTER,
                    y_align: Clutter.ActorAlign.CENTER, style_class: 'elvora-taskbar-app-content'});
                // Shell textures use logical pixels, actor allocations use stage units.
                const scale = this._vertical ? St.ThemeContext.get_for_stage(global.stage).scale_factor : 1;
                const icon = app.create_icon_texture(Math.ceil(this._geometry.icon / scale));
                if (this._vertical) {
                    icon.set_size(this._geometry.icon, this._geometry.icon);
                    content.set_style('spacing: 0;');
                }
                content.add_child(icon);
                const indicator = new St.Widget({style_class: 'elvora-taskbar-indicator',
                    x_align: Clutter.ActorAlign.CENTER});
                content.add_child(indicator);
                const button = this._appButton(app, content, icon);
                if (this._favorites.isFavorite(id) && global.settings.is_writable('favorite-apps'))
                    this._attachDrag(button, app);
                this._appButtons.set(id, button);
                this._apps.add_child(button);
            }
            if (!this._vertical && this._shown.apps && (selection.overflow || selection.ids.length === 0))
                this._apps.add_child(this._symbolic('Window overview', 'view-more-symbolic',
                    () => Main.overview.show()));
            if(restore)this._appButtons.get(restore)?.grab_key_focus();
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
        const monitor = this._monitor;
        if (!monitor || !this._geometry) { this._setVisible(false, true); return; }
        if(this._vertical){
            this._root.set_height(-1);
            const [,height]=this._root.get_preferred_height(this._geometry.width);
            this._bounds=verticalBounds(this._lane,this._geometry,height);
            this._root.set_height(this._bounds.height);
        }else{
            const [,width]=this._root.get_preferred_width(-1);
            this._bounds=dockBounds(monitor,width,this._geometry.height,this._preferences.get_int('alignment'));
        }
        this._root.set_position(this._bounds.x, this._bounds.y);
        this._syncVisibility();
    }

    disable() {
        this._disabling = true;
        this._previews?.close();
        this._laneUnsubscribe?.();this._laneUnsubscribe=null;this._unregisterPreview?.();this._unregisterPreview=null;
        if (this._focusBinding) { Main.wm.removeKeybinding('focus-taskbar'); this._focusBinding = false; }
        this._endDrag();
        if (this._timer) { GLib.source_remove(this._timer); this._timer = 0; }
        if (this._refreshSource) { GLib.source_remove(this._refreshSource); this._refreshSource = 0; }
        if (this._themeSource) { GLib.source_remove(this._themeSource); this._themeSource = 0; }
        for (const [object, id] of this._signals ?? []) object.disconnect(id);
        this._nativeDashReady = false;
        this._releaseNativeDash();
        this._themeProbe?.destroy();
        this._themeProbe = this._openbar = this._a11y = this._palette = null;
        this._destroyMenus();
        if (this._root) {
            this._root.remove_all_transitions();
            if (this._chromeAdded) Main.layoutManager.removeChrome(this._root);
            this._root.destroy();
        }
        this._signals = [];
        this._root = this._left = this._apps = this._right = null;
        this._appSystem = this._favorites = this._tracker = this._interface = null;
        this._geometry = this._appKey = this._appButtons = this._bounds = this._monitor = this._shown = null;
        this._preferences = this._menuManager = this._previews = this._folderPanel = null;
        this._blurLayers = [];
        this._chromeAdded = false;
    }
}
