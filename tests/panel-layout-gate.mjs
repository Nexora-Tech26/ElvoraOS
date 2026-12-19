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
const center = new Box(), right = new Box();
const clock = {parent: null, get_parent() {return this.parent;}};
const quick = {parent: null};
center.insert_child_at_index(clock, 0);
right.insert_child_at_index(quick, 0);
let callback, idleCallback, disconnected = false;
const Main = {
    panel: {_centerBox: center, _rightBox: right, statusArea: {dateMenu: {container: clock}}},
    sessionMode: {isLocked: false, connect(_, cb) {callback = cb; return 1;}, disconnect(id) {assert.equal(id, 1); disconnected = true;}},
};
const GLib = {PRIORITY_DEFAULT_IDLE: 0, SOURCE_REMOVE: false, idle_add(_, cb) {idleCallback = cb; return 2;}, source_remove() {idleCallback = null;}};
const source = fs.readFileSync('image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/extension.js', 'utf8')
    .replace(/^import .*;$/gm, '').replace('export default class', 'class');
const Klass = vm.runInNewContext(source + '\nElvoraPanelLayout', {Main, GLib, Extension: class {}});
const ext = new Klass();
ext.enable();
assert.deepEqual(right.children, [clock, quick]);
assert.equal(center.children.length, 0);
callback(); idleCallback();
assert.deepEqual(right.children, [clock, quick]);
ext.disable();
assert.deepEqual(center.children, [clock]);
assert.deepEqual(right.children, [quick]);
assert.equal(disconnected, true);
Main.sessionMode.isLocked = true;
const locked = new Klass();
locked.enable();
assert.deepEqual(center.children, [clock]);
locked.disable();
console.log('ELVORA_PANEL_LAYOUT_GATE_OK');
