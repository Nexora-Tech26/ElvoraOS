import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class ElvoraTaskbarPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({title: 'Taskbar'});
        const group = new Adw.PreferencesGroup({title: 'Behavior'});
        for (const [key, title] of [['auto-hide', 'Intelligent auto-hide'], ['blur', 'Background blur']]) {
            const row = new Adw.SwitchRow({title});
            settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            group.add(row);
        }
        page.add(group);
        window.add(page);
        window._elvoraSettings = settings;
    }
}
