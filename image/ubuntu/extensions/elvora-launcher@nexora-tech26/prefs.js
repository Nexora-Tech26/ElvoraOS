import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import Gtk from 'gi://Gtk';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';
import {APPEARANCE} from './taskbar-model.js';

export default class ElvoraTaskbarPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({title: 'Taskbar', icon_name: 'preferences-desktop-display-symbolic'});
        const appearance = new Adw.PreferencesGroup({title: 'Appearance',
            description: 'Changes apply immediately. Smaller displays automatically use compact spacing.'});
        const behavior = new Adw.PreferencesGroup({title: 'Behavior', description: 'Super+Alt+D focuses the taskbar. Use arrows, Tab, Enter and Escape to navigate.'});
        const layout = new Adw.PreferencesGroup({title: 'Layout and displays',
            description: 'The taskbar stays on the bottom edge. If its selected display is disconnected, it returns to the primary display.'});
        page.add(appearance);
        page.add(layout);
        page.add(behavior);
        window.add(page);

        const changedIds = [];
        for (const {key, min, max, title, subtitle} of APPEARANCE) {
            const adjustment = new Gtk.Adjustment({lower: min, upper: max, step_increment: 1,
                page_increment: 5, value: settings.get_int(key)});
            const row = new Adw.SpinRow({title, subtitle, adjustment, digits: 0, numeric: true});
            adjustment.connect('value-changed', () => {
                const value = Math.round(adjustment.get_value());
                if (settings.is_writable(key) && settings.get_int(key) !== value)
                    settings.set_int(key, value);
            });
            changedIds.push(settings.connect('changed::' + key, () => {
                const value = settings.get_int(key);
                if (adjustment.get_value() !== value) adjustment.set_value(value);
            }));
            settings.bind_writable(key, row, 'sensitive', false);
            appearance.add(row);
        }
        const resetRow = new Adw.ActionRow({title: 'Restore defaults', subtitle: 'Reset sizes, spacing, corners, opacity and blur strength.'});
        const reset = new Gtk.Button({label: 'Reset appearance', valign: Gtk.Align.CENTER});
        reset.connect('clicked', () => {
            for (const {key} of APPEARANCE)
                if (settings.is_writable(key)) settings.reset(key);
        });
        resetRow.add_suffix(reset);
        appearance.add(resetRow);

        for (const [key, title, subtitle] of [
            ['auto-hide', 'Intelligent auto-hide', 'Reveal the taskbar when the pointer touches the bottom edge.'],
            ['blur', 'Background blur', 'Disable to reduce graphics usage.'],
            ['animations', 'Taskbar animations', 'Respect the system animation preference.'],
            ['hover-zoom', 'Icon magnification', 'Enlarge icons slightly when hovered.'],
        ]) {
            const row = new Adw.SwitchRow({title, subtitle});
            settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            behavior.add(row);
        }
        for (const [key, title, subtitle, choices] of [
            ['monitor', 'Display', 'Choose the primary display or a GNOME monitor number.',
                ['Primary display', ...Array.from({length: 16}, (_, i) => 'Monitor ' + (i + 1))]],
            ['alignment', 'Alignment', 'Position the floating islands along the bottom edge.',
                ['Center', 'Left', 'Right']],
        ]) {
            const row = new Adw.ComboRow({title, subtitle,
                model: Gtk.StringList.new(choices), selected: settings.get_int(key)});
            row.connect('notify::selected', () => {
                if (settings.is_writable(key) && row.selected < choices.length &&
                    settings.get_int(key) !== row.selected) settings.set_int(key, row.selected);
            });
            changedIds.push(settings.connect('changed::' + key, () => {
                row.selected = settings.get_int(key);
            }));
            settings.bind_writable(key, row, 'sensitive', false);
            layout.add(row);
        }
        for (const [key, title, subtitle] of [
            ['show-launcher', 'Application launcher', 'Show the left application grid button. It remains available if all islands are disabled.'],
            ['show-apps', 'Applications', 'Show pinned and running applications.'],
            ['show-folders', 'Folder shortcuts', 'Show Downloads, Pictures and Documents.'],
        ]) {
            const row = new Adw.SwitchRow({title, subtitle});
            settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            layout.add(row);
        }
        window.connect('close-request', () => {
            for (const id of changedIds.splice(0)) settings.disconnect(id);
            return false;
        });
        window._elvoraSettings = settings;
    }
}
