import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import {capture, detach, restore} from './layout.js';

export default class ElvoraNotifications extends Extension {
    enable() {
        this._modeId = Main.sessionMode.connect('updated', () => this._syncSession());
        this._syncSession();
    }

    _syncQuickBox(box) {
        if (this._quickBox === box) return;
        if (this._quickBox && this._quickOwned) {
            try { this._quickBox.remove_style_class_name('elvora-quick-settings'); } catch (_) {}
        }
        this._quickBox = box;
        this._quickOwned = Boolean(box && !box.has_style_class_name('elvora-quick-settings'));
        if (this._quickOwned) box.add_style_class_name('elvora-quick-settings');
    }

    _syncSession() {
        const mode = Main.sessionMode;
        if (mode.isLocked || mode.isGreeter || !mode.hasNotifications) {
            this._detach();
            this._syncQuickBox(null);
            return;
        }
        this._syncQuickBox(Main.panel.statusArea.quickSettings?.menu?.box ?? null);
        const date = Main.panel.statusArea.dateMenu;
        if (this._button && date !== this._activeDate) this._detach();
        if (!this._button && date) this._attach(date);
    }

    _attach(date) {
        const list = date?._messageList;
        const indicator = date?._indicator;
        const clock = date?._clockDisplay;
        const indicatorBox = indicator?.get_parent();
        const children = indicatorBox?.get_children() ?? [];
        // GNOME 50 clock box: mirrored spacer, clock label, native unread indicator.
        // Bail out without changing the existing calendar for an unexpected layout.
        if (!list || typeof list.maybeCollapseMessageGroupForEvent !== 'function' ||
            children.length !== 3 || children[1] !== clock || children[2] !== indicator)
            return;

        this._listRecord = capture(list);
        this._padRecord = capture(children[0]);
        this._indicatorRecord = capture(indicator);
        if (!this._listRecord || !this._padRecord || !this._indicatorRecord)
            return;

        try {
            this._settings = new Gio.Settings({schema_id: 'org.gnome.desktop.notifications'});
            this._button = new PanelMenu.Button(0.5, 'Notifications');
            this._button.accessible_name = 'Notifications';
            const icons = new St.BoxLayout({style_class: 'elvora-notification-indicator'});
            icons.add_child(new St.Icon({icon_name: 'preferences-system-notifications-symbolic',
                style_class: 'system-status-icon'}));
            this._button.add_child(icons);
            this._button.menu.box.add_style_class_name('elvora-notifications-popup');

            this._dnd = new PopupMenu.PopupSwitchMenuItem('Do Not Disturb',
                !this._settings.get_boolean('show-banners'));
            this._dnd.connect('toggled', (_item, active) =>
                this._settings.set_boolean('show-banners', !active));
            this._settings.connectObject('changed::show-banners', () =>
                this._dnd.setToggleState(!this._settings.get_boolean('show-banners')), this._button);
            this._button.menu.addMenuItem(this._dnd);

            date.menu.close();
            detach(this._listRecord);
            // Keep a zero-size slot for extensions that inspect the original
            // two-column date-menu layout. It carries no notification content.
            this._calendarSlot = new St.Widget({visible: false, reactive: false});
            this._listRecord.parent.insert_child_at_index(this._calendarSlot, this._listRecord.index);
            this._button.menu.box.add_child(list);
            detach(this._padRecord);
            detach(this._indicatorRecord);
            icons.add_child(indicator);

            for (const event of ['button', 'touch', 'key']) {
                this._button.menu.actor.connectObject('captured-event::' + event,
                    (_actor, e) => list.maybeCollapseMessageGroupForEvent(e), this._button);
            }

            // Preserve notification activation and close this popup when an app opens.
            const watchNotification = n => n.connectObject('activated', () =>
                this._button?.menu.close(), this._button);
            const watchSource = source => {
                source.connectObject('notification-added', (_source, n) =>
                    watchNotification(n), this._button);
                source.notifications.forEach(watchNotification);
            };
            Main.messageTray.getSources().forEach(watchSource);
            Main.messageTray.connectObject('source-added', (_tray, source) =>
                watchSource(source), this._button);

            Main.panel.addToStatusArea('elvora-notifications', this._button, 2, 'right');
            this._oldAlignment = Main.messageTray.bannerAlignment;
            Main.messageTray.bannerAlignment = Clutter.ActorAlign.END;
            this._activeDate = date;
        } catch (error) {
            this._detach();
            console.error('[Elvora Notifications] Restored native calendar: ' + error.message);
        }
    }

    _detach() {
        // Release all native actors before destroying our panel menu. Each cleanup
        // is independent so a replaced GNOME actor cannot block the others.
        const safe = action => {
            try { action(); } catch (error) {
                console.warn('[Elvora Notifications] Cleanup: ' + error.message);
            }
        };
        safe(() => this._button?.menu.close());
        safe(() => this._calendarSlot?.destroy());
        this._calendarSlot = null;
        for (const record of [this._listRecord, this._padRecord, this._indicatorRecord])
            safe(() => restore(record));
        if (this._oldAlignment !== undefined &&
            Main.messageTray.bannerAlignment === Clutter.ActorAlign.END)
            Main.messageTray.bannerAlignment = this._oldAlignment;
        safe(() => this._button?.destroy());
        this._button = this._dnd = this._settings = this._activeDate = null;
        this._listRecord = this._padRecord = this._indicatorRecord = null;
        this._oldAlignment = undefined;
    }

    disable() {
        if (this._modeId) Main.sessionMode.disconnect(this._modeId);
        this._modeId = 0;
        this._detach();
        this._syncQuickBox(null);
    }
}
