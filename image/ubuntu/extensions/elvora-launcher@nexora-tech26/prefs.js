import Adw from 'gi://Adw';
import Gio from 'gi://Gio';
import {ExtensionPreferences} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class ElvoraTaskbarPreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();
        const page = new Adw.PreferencesPage({title: 'Taskbar', icon_name: 'preferences-desktop-display-symbolic'});
        const group = new Adw.PreferencesGroup({title: 'Appearance and behavior'});
        page.add(group);
        window.add(page);
        for (const [key, title, subtitle] of [
            ['auto-hide', 'Intelligent auto-hide', 'Reveal the taskbar when the pointer touches the bottom edge.'],
            ['blur', 'Background blur', 'Disable to reduce graphics usage.'],
            ['animations', 'Taskbar animations', 'Respect the system animation preference.'],
            ['hover-zoom', 'Icon magnification', 'Enlarge icons slightly when hovered.'],
        ]) {
            const row = new Adw.SwitchRow({title, subtitle});
            settings.bind(key, row, 'active', Gio.SettingsBindFlags.DEFAULT);
            group.add(row);
        }
        window._elvoraSettings = settings;
    }
}
