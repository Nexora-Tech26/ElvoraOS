import {DesktopWidgets} from './desktop-widgets.js';
import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {FrameRenderer} from './frame-renderer.js';
import {PaletteBridge} from './palette-bridge.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class ElvoraPanelLayout extends Extension {
    enable() {
        this._idle = 0;
        this._origin = null;
        this._actor = null;
        this._styled = new Map();
        this._palette = null;
        try {
            this._palette = new PaletteBridge();
            this._palette.start();
        } catch (error) {
            this._palette?.stop();
            this._palette = null;
            console.warn('[Elvora Palette] ' + error.message);
        }
        this._frame = null;
        try {
            this._frame = new FrameRenderer();
            this._frame.start();
        } catch (error) {
            this._frame?.stop();
            this._frame = null;
            console.warn('[Elvora Frame] ' + error.message);
        }
        try{
            this._searchSettings=Gio.Settings.new('org.elvora.shell.search');
            Main.wm.addKeybinding('elvora-search',this._searchSettings,Meta.KeyBindingFlags.NONE,
                Shell.ActionMode.NORMAL,()=>this._frame?.toggleSpotlight());
            this._searchBinding=true;
        }catch(e){console.warn('[Elvora Search] Shortcut unavailable: '+e.message);}
        try{this._widgets=new DesktopWidgets();}catch(e){console.warn('[Elvora Widgets] '+e.message);}
        this._modeId = Main.sessionMode.connect('updated', () => this._queue());
        this._syncShellClasses();
        this._moveClock();
    }

    _queue() {
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idle = 0;
            this._syncShellClasses();
            this._moveClock();
            return GLib.SOURCE_REMOVE;
        });
    }

    _syncShellClasses() {
        const mode = Main.sessionMode;
        const active = !mode.isLocked && !mode.isGreeter;
        const targets = [
            ['elvora-shell-panel', Main.panel],
            ['elvora-shell-overview', Main.layoutManager?.overviewGroup],
            ['elvora-calendar', Main.panel.statusArea.dateMenu?.menu?.box],
        ];
        for (const [name, candidate] of targets) {
            const actor = active ? candidate : null;
            const old = this._styled.get(name);
            if (old?.actor === actor) continue;
            if (old?.owned) {
                try { old.actor.remove_style_class_name(name); } catch (_) { /* replaced actor */ }
            }
            this._styled.delete(name);
            if (!actor?.add_style_class_name) continue;
            const owned = !actor.has_style_class_name(name);
            if (owned) actor.add_style_class_name(name);
            this._styled.set(name, {actor, owned});
        }
        this._palette?.target(active ? this._styled.get('elvora-calendar')?.actor : null);
    }

    _moveClock() {
        if (Main.sessionMode.isLocked || Main.sessionMode.isGreeter) {
            this._restoreClock();
            return;
        }
        const actor = Main.panel.statusArea.dateMenu?.container;
        const center = Main.panel._centerBox;
        const right = Main.panel._rightBox;
        if (!actor || !center || !right)
            return;
        if (this._actor && this._actor !== actor) this._restoreClock();
        const parent = actor.get_parent();
        if (parent !== center)
            return; // respect other extensions that already own this position
        this._actor = actor;
        this._origin = parent;
        this._index = parent.get_children().indexOf(actor);
        parent.remove_child(actor);
        right.insert_child_at_index(actor, 0);
    }

    _restoreClock() {
        const actor = this._actor, origin = this._origin, index = this._index;
        this._origin = this._actor = null;
        if (!actor || !origin) return;
        try {
            // Never take a clock owned by a different extension.
            if (actor.get_parent() !== Main.panel._rightBox) return;
            Main.panel._rightBox.remove_child(actor);
            origin.insert_child_at_index(actor, Math.min(Math.max(0, index), origin.get_n_children()));
        } catch (error) {
            console.warn('[Elvora Panel] Native clock restoration unavailable: ' + error.message);
        }
    }

    disable() {
        this._widgets?.destroy();this._widgets=null;
        if(this._searchBinding){Main.wm.removeKeybinding('elvora-search');this._searchBinding=false;}
        this._searchSettings=null;
        this._frame?.stop();
        this._frame = null;
        this._palette?.stop();
        this._palette = null;
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = 0;
        if (this._modeId)
            Main.sessionMode.disconnect(this._modeId);
        this._modeId = 0;
        for (const [name, record] of this._styled ?? []) {
            if (record.owned) {
                try { record.actor.remove_style_class_name(name); } catch (_) { /* replaced actor */ }
            }
        }
        this._styled?.clear();
        this._restoreClock();
    }
}
