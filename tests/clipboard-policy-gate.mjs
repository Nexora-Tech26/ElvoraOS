import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Evaluate just the pinned release's policy/query methods with mock clipboard.
const source = fs.readFileSync(process.argv[2], 'utf8');
function method(name) {
    const start = source.indexOf('  ' + name + '(');
    assert.ok(start >= 0, name);
    const end = source.indexOf('\n  }', start);
    assert.ok(end > start, name);
    return source.slice(start, end + 4);
}
const context = {
    PRIVATE_MODE: false,
    IGNORE_PASSWORD_MIMES: true,
    St: {ClipboardType: {CLIPBOARD: 1, PRIMARY: 2}},
    console: {log() {}},
};
let mimes = [], calls = [], pending;
context.Clipboard = {
    get_mimetypes(kind) {calls.push(kind); return mimes;},
    get_text(kind, callback) {calls.push(kind); pending = callback;},
};
const test = vm.runInNewContext('({' + [
    method('_shouldAbortClipboardQuery'),
    method('_queryClipboard'),
    method('_queryPrimaryClipboard'),
].join(',') + '})', context);
test.settings = {};
let saved = 0;
test._processClipboardContent = () => {saved++;};
mimes = ['x-kde-passwordManagerHint'];
test._queryClipboard();
assert.deepEqual(calls, [1]);
assert.equal(pending, undefined);
mimes = [];
calls = [];
test._queryClipboard();
assert.deepEqual(calls, [1, 1]);
context.PRIVATE_MODE = true;
pending(null, 'sensitive');
assert.equal(saved, 0);
calls = [];
test._queryClipboard();
assert.deepEqual(calls, []);
context.PRIVATE_MODE = false;
test._queryClipboard();
pending(null, 'normal');
assert.equal(saved, 1);
mimes = ['x-kde-passwordManagerHint'];
calls = [];
test._queryPrimaryClipboard();
assert.deepEqual(calls, [2]);
console.log('ELVORA_CLIPBOARD_POLICY_GATE_OK');
