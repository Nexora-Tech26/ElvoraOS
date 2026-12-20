import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function load(path, name, globals) {
    const source = fs.readFileSync(path, 'utf8')
        .replace(/^import .*;$/gm, '').replace('export default class', 'class');
    return vm.runInNewContext(source + '\n' + name, {Extension: class {}, console, ...globals});
}
class Dash {
    constructor(visible = true) { this.visible = visible; this.handlers = new Map(); this.next = 1; }
    connect(_, cb) { const i = this.next++; this.handlers.set(i, cb); return i; }
    disconnect(i) { assert(this.handlers.delete(i)); }
    hide() { if (this.visible) {this.visible = false; this.emit();} }
    show() { if (!this.visible) {this.visible = true; this.emit();} }
    emit() { for (const cb of this.handlers.values()) cb(); }
}
const mode = {isLocked:false, isGreeter:false, hasNotifications:true};
const dash = new Dash();
const monitor = {index:0};
const Main = {sessionMode:mode, overview:{dash}, layoutManager:{monitors:[monitor]}};
const Taskbar = load('image/ubuntu/extensions/elvora-launcher@nexora-tech26/extension.js', 'ElvoraTaskbar', {Main});
const taskbar = new Taskbar();
Object.assign(taskbar,{_nativeDash:null,_nativeDashSignal:0,_nativeDashReady:false,_layoutHealthy:true,
    _root:{},_geometry:{},_bounds:{},_monitor:monitor});
taskbar._syncNativeDash();
assert.equal(dash.visible,true,'native launcher available before replacement is ready');
taskbar._nativeDashReady = true;
taskbar._syncNativeDash();
assert.equal(dash.visible,false);
assert.equal(dash.handlers.size,1);
dash.show();
assert.equal(dash.visible,false,'native dash cannot reappear while owned');
mode.isLocked = true;
taskbar._syncNativeDash();
assert.equal(dash.visible,true,'native actor restored at lock');
assert.equal(dash.handlers.size,0);
mode.isLocked = false;
taskbar._syncNativeDash();
assert.equal(dash.visible,false);
Main.layoutManager.monitors = [];
taskbar._syncNativeDash();
assert.equal(dash.visible,true,'native launcher restored when no monitor is usable');
Main.layoutManager.monitors = [monitor];
taskbar._syncNativeDash();
const next = new Dash();
Main.overview.dash = next;
taskbar._syncNativeDash();
assert.equal(dash.visible,true,'old actor restored');
assert.equal(next.visible,false,'new actor hidden');
taskbar._releaseNativeDash();
assert.equal(next.visible,true);
// A layout exception restores native dash and hides the partial replacement.
taskbar._syncNativeDash();
let fallbackHidden = false;
taskbar._rebuildLayout = () => { throw new Error('injected layout failure'); };
taskbar._setVisible = visible => { fallbackHidden = !visible; };
taskbar._rebuild();
assert.equal(next.visible,true);
assert.equal(taskbar._bounds,null);
assert.equal(taskbar._layoutHealthy,false);
assert(fallbackHidden);
taskbar._bounds = {};
taskbar._syncNativeDash();
assert.equal(next.visible,true, "stale geometry cannot hide native dash");
taskbar._layoutHealthy = true;
const alreadyHidden = new Dash(false);
Main.overview.dash = alreadyHidden;
taskbar._syncNativeDash();
taskbar._releaseNativeDash();
assert.equal(alreadyHidden.visible,false,'do not change someone else’s original visibility');

function styled() {
    const classes = new Set();
    return {classes, has_style_class_name:n=>classes.has(n), add_style_class_name:n=>classes.add(n),
        remove_style_class_name:n=>classes.delete(n)};
}
const quick = styled(), date = {};
Main.panel = {statusArea:{quickSettings:{menu:{box:quick}},dateMenu:date}};
Main.messageTray = {bannerAlignment:0};
let callback, disconnected = false;
mode.connect = (_,cb) => { callback=cb; return 7; };
mode.disconnect = id => {assert.equal(id,7); disconnected=true;};
const restored = [];
const Notifications = load('image/ubuntu/extensions/elvora-notifications@nexora-tech26/extension.js','ElvoraNotifications',
    {Main,Clutter:{ActorAlign:{END:1}},restore: record=>{if(record)restored.push(record);}});
const notifications = new Notifications();
let attachments = 0, destroys = 0;
notifications._attach = function (actor) {
    attachments++;
    this._activeDate = actor;
    this._button = {menu:{close(){}},destroy(){destroys++;}};
    this._listRecord = 'list'; this._padRecord = 'pad'; this._indicatorRecord = 'indicator';
    this._oldAlignment = Main.messageTray.bannerAlignment;
    Main.messageTray.bannerAlignment = 1;
};
notifications.enable();
assert.equal(attachments,1);
assert(quick.classes.has('elvora-quick-settings'));
callback();
assert.equal(attachments,1,'no duplicate menu');
mode.isLocked = true;
callback();
assert.equal(destroys,1);
assert.deepEqual(restored,['list','pad','indicator']);
assert.equal(Main.messageTray.bannerAlignment,0);
assert.equal(quick.classes.size,0);
mode.isLocked = false;
callback();
assert.equal(attachments,2);
Main.panel.statusArea.dateMenu = {};
callback();
assert.equal(attachments,3,'rebind when date menu is recreated');
assert.equal(destroys,2);
mode.hasNotifications = false;
callback();
assert.equal(destroys,3);
mode.hasNotifications = true;
callback();
assert.equal(attachments,4);
notifications.disable();
assert.equal(destroys,4);
assert(disconnected);
assert.equal(quick.classes.size,0);
console.log('ELVORA_SESSION_LIFECYCLE_GATE_OK');
