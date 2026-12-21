import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

const HEX = /^#[0-9a-f]{6}$/i;

// A narrow compatibility bridge: only an accent outline on our own calendar
// class. Existing theme providers retain background and text ownership.
export class PaletteBridge {
    constructor() {
        this._dir = GLib.build_filenamev([GLib.get_user_state_dir(),'elvora','material-expressive']);
        this._path = GLib.build_filenamev([this._dir,'palette.json']);
        this._actor = null;
        this._original = null;
        this._applied = null;
        this._monitor = null;
        this._signal = 0;
    }
    start() {
        if (GLib.mkdir_with_parents(this._dir, 0o700) !== 0)
            throw new Error('Palette state directory unavailable');
        this._monitor = Gio.File.new_for_path(this._dir).monitor_directory(Gio.FileMonitorFlags.WATCH_MOVES,null);
        this._signal = this._monitor.connect('changed', (_monitor,file,other) => {
            if (file?.get_basename() === 'palette.json' || other?.get_basename() === 'palette.json')
                this.refresh();
        });
    }
    target(actor) {
        if (actor !== this._actor) {
            this._release();
            this._actor = actor ?? null;
        }
        this.refresh();
    }
    refresh() {
        const actor = this._actor;
        if (!actor?.get_style || !actor?.set_style) return;
        try {
            const [ok,bytes] = GLib.file_get_contents(this._path);
            if (!ok || bytes.length > 32768) return;
            const data = JSON.parse(new TextDecoder().decode(bytes));
            const primary = data?.active?.primary;
            if (data.version !== 1 || typeof primary !== 'string' || !HEX.test(primary)) return;
            const current = actor.get_style();
            if (this._applied !== null && current !== this._applied) {
                // A different provider took ownership; do not overwrite it.
                this._original = this._applied = null;
                return;
            }
            if (this._applied === null) {
                if (current) return;
                this._original = current;
            }
            const style = 'border: 1px solid ' + primary + ';';
            if (style !== this._applied) {
                actor.set_style(style);
                this._applied = style;
            }
        } catch (_) { /* Missing/malformed palette: leave the current native theme. */ }
    }
    _release() {
        try {
            if (this._applied !== null && this._actor?.get_style() === this._applied)
                this._actor.set_style(this._original);
        } catch (_) { /* destroyed actor */ }
        this._actor = this._original = this._applied = null;
    }
    stop() {
        if (this._signal) this._monitor.disconnect(this._signal);
        this._signal = 0;
        this._monitor?.cancel();
        this._monitor = null;
        this._release();
    }
}
