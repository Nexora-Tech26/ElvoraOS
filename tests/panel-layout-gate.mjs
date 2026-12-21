import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

class Box {
    constructor() { this.children = []; }
    get_children() { return this.children; }
    get_n_children() { return this.children.length; }
    remove_child(actor) {
        assert.equal(actor.parent, this);
        this.children.splice(this.children.indexOf(actor), 1);
        actor.parent = null;
    }
    insert_child_at_index(actor, index) {
        assert.equal(actor.parent, null);
        this.children.splice(index, 0, actor);
        actor.parent = this;
    }
}
function styleActor() {
    const classes = new Set();
    return {classes, has_style_class_name: name => classes.has(name),
        add_style_class_name: name => classes.add(name), remove_style_class_name: name => classes.delete(name)};
}
const calendar = styleActor(), overview = styleActor(), panel = styleActor();
const center = new Box(), right = new Box();
const clock = {parent: null, get_parent() {return this.parent;}};
const quick = {parent: null};
center.insert_child_at_index(clock, 0);
right.insert_child_at_index(quick, 0);
let callback, idleCallback, disconnected = false;
const Main = {
    panel: {...panel, _centerBox: center, _rightBox: right, statusArea: {dateMenu: {container: clock, menu: {box: calendar}}}},
    layoutManager: {overviewGroup: overview},
    sessionMode: {isLocked: false, connect(_, cb) {callback = cb; return 1;}, disconnect(id) {assert.equal(id, 1); disconnected = true;}},
};
const GLib = {PRIORITY_DEFAULT_IDLE: 0, SOURCE_REMOVE: false, idle_add(_, cb) {idleCallback = cb; return 2;}, source_remove() {idleCallback = null;}};
const source = fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/extension.js', 'utf8')
    .replace(/^import .*;$/gm, '').replace('export default class', 'class');
const paletteTargets = [];
let paletteStops = 0;
class PaletteBridge {
    start() {}
    target(actor) { paletteTargets.push(actor); }
    stop() { paletteStops++; }
}
let framesStarted=0, framesStopped=0;
class FrameRenderer {start(){framesStarted++;} stop(){framesStopped++;}}
const Klass = vm.runInNewContext(source + '\nElvoraPanelLayout', {Main, GLib, PaletteBridge, FrameRenderer, Extension: class {}});
const ext = new Klass();
ext.enable();
assert.deepEqual(right.children, [clock, quick]);
assert.equal(center.children.length, 0);
assert(panel.classes.has('elvora-shell-panel'));
assert(calendar.classes.has('elvora-calendar'));
assert.equal(paletteTargets.at(-1),calendar);
assert(overview.classes.has('elvora-shell-overview'));
callback(); idleCallback();
assert.deepEqual(right.children, [clock, quick]);
Main.sessionMode.isLocked = true;
callback(); idleCallback();
assert.equal(calendar.classes.size, 0);
assert.equal(paletteTargets.at(-1),null);
assert.equal(overview.classes.size, 0);
assert.deepEqual(center.children, [clock]);
assert.deepEqual(right.children, [quick]);
Main.sessionMode.isLocked = false;
callback(); idleCallback();
assert(calendar.classes.has('elvora-calendar'));
assert.equal(paletteTargets.at(-1),calendar);
ext.disable();
assert.equal(panel.classes.size, 0);
assert.equal(calendar.classes.size, 0);
assert.equal(overview.classes.size, 0);
assert.deepEqual(center.children, [clock]);
assert.deepEqual(right.children, [quick]);
assert.equal(disconnected, true);
assert.equal(paletteStops,1);
Main.sessionMode.isLocked = true;
const locked = new Klass();
locked.enable();
assert.deepEqual(center.children, [clock]);
locked.disable();
assert.equal(framesStarted,2);
assert.equal(framesStopped,2);
console.log('ELVORA_PANEL_LAYOUT_GATE_OK');
