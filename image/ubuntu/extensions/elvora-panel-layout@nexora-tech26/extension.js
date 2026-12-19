import GLib from 'gi://GLib';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

export default class ElvoraPanelLayout extends Extension {
    enable() {
        this._idle = 0;
        this._origin = null;
        this._actor = null;
        this._modeId = Main.sessionMode.connect('updated', () => this._queue());
        this._moveClock();
    }

    _queue() {
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = GLib.idle_add(GLib.PRIORITY_DEFAULT_IDLE, () => {
            this._idle = 0;
            this._moveClock();
            return GLib.SOURCE_REMOVE;
        });
    }

    _moveClock() {
        if (Main.sessionMode.isLocked || Main.sessionMode.isGreeter)
            return;
        const actor = Main.panel.statusArea.dateMenu?.container;
        const center = Main.panel._centerBox;
        const right = Main.panel._rightBox;
        if (!actor || !center || !right)
            return;
        const parent = actor.get_parent();
        if (parent !== center)
            return; // respect other extensions that already own this position
        this._actor = actor;
        this._origin = parent;
        this._index = parent.get_children().indexOf(actor);
        parent.remove_child(actor);
        right.insert_child_at_index(actor, 0);
    }

    disable() {
        if (this._idle)
            GLib.source_remove(this._idle);
        this._idle = 0;
        if (this._modeId)
            Main.sessionMode.disconnect(this._modeId);
        this._modeId = 0;
        const actor = Main.panel.statusArea.dateMenu?.container;
        if (actor && actor === this._actor && this._origin &&
            actor.get_parent() === Main.panel._rightBox) {
            Main.panel._rightBox.remove_child(actor);
            const index = Math.min(Math.max(0, this._index), this._origin.get_n_children());
            this._origin.insert_child_at_index(actor, index);
        }
        this._origin = this._actor = null;
    }
}
