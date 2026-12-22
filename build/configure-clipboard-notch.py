#!/usr/bin/env python3
"""Expose a bounded read/restore bridge from the pinned clipboard provider."""
from pathlib import Path
import sys

p = Path(sys.argv[1]) / "extension.js"
s = p.read_text()
anchor = "  _selectEntry(entry, updateClipboard, triggerPaste) {"
assert s.count(anchor) == 1
# These are the provider's source-of-truth linked lists, not paginated UI items.
for contract in ("this.entries.last()", "this.favoriteEntries.last()", "entry.prev", "entry.type === DS.TYPE_TEXT", "PRIVATE_MODE"):
    assert contract in s, contract
bridge = """  // Elvora's notch is a view of this provider; it never records the clipboard.
  elvoraNotchSnapshot() {
    const privateMode = !this.settings || this.settings.get_boolean('private-mode') || PRIVATE_MODE;
    const ready = Boolean(this.settings && this.entries && this.favoriteEntries);
    const entries = [];
    if (!ready || privateMode) return {privateMode: Boolean(privateMode), ready, entries};
    for (const [list, limit] of [[this.favoriteEntries, 4], [this.entries, 12]]) {
      for (let entry = list.last(); entry && entries.length < limit; entry = entry.prev) {
        if (entry.type !== DS.TYPE_TEXT || typeof entry.text !== 'string') continue;
        const preview = entry.text.slice(0, 160).replace(/\\s+/gu, ' ').trim();
        if (!preview) continue;
        entries.push({id: entry.id, token: entry, preview, favorite: Boolean(entry.favorite)});
      }
    }
    return {privateMode: false, ready, entries};
  }

  elvoraNotchSelect(token) {
    if (!this.settings || this.settings.get_boolean('private-mode') || PRIVATE_MODE || !token) return false;
    for (const list of [this.favoriteEntries, this.entries]) {
      if (!list) continue;
      for (let entry = list.last(); entry; entry = entry.prev) {
        if (entry === token && entry.type === DS.TYPE_TEXT) {
          this._selectEntry(entry, true, false);
          return true;
        }
      }
    }
    return false;
  }

"""
s = s.replace(anchor, bridge + anchor, 1)
p.write_text(s)
