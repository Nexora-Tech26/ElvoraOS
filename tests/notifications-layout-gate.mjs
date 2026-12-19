import assert from 'node:assert/strict';
import fs from 'node:fs';
const path = 'image/ubuntu/extensions/elvora-notifications@nexora-tech26/layout.js';
const {capture, detach, restore} = await import('data:text/javascript;base64,' +
    Buffer.from(fs.readFileSync(path)).toString('base64'));

class Box {
    children = [];
    get_children() {return this.children;}
    get_n_children() {return this.children.length;}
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
    add_child(actor) {this.insert_child_at_index(actor, this.children.length);}
}
function actor() {return {parent: null, get_parent() {return this.parent;}};}
const list = actor(), calendar = actor(), pad = actor(), clock = actor(), indicator = actor();
const datePopup = new Box(), clockBox = new Box(), notificationPopup = new Box(), bell = new Box();
datePopup.add_child(list); datePopup.add_child(calendar);
clockBox.add_child(pad); clockBox.add_child(clock); clockBox.add_child(indicator);
const listRec = capture(list), padRec = capture(pad), indicatorRec = capture(indicator);
detach(listRec); notificationPopup.add_child(list);
detach(padRec); detach(indicatorRec); bell.add_child(indicator);
assert.deepEqual(datePopup.children, [calendar]);
assert.deepEqual(clockBox.children, [clock]);
assert.deepEqual(notificationPopup.children, [list]);
assert.deepEqual(bell.children, [indicator]);
restore(listRec); restore(padRec); restore(indicatorRec);
assert.deepEqual(datePopup.children, [list, calendar]);
assert.deepEqual(clockBox.children, [pad, clock, indicator]);
assert.deepEqual(notificationPopup.children, []);
assert.deepEqual(bell.children, []);
restore(listRec);
assert.equal(capture(actor()), null);
console.log('ELVORA_NOTIFICATION_LAYOUT_GATE_OK');
