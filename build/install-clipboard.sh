#!/usr/bin/env bash
# Reviewed GNOME Extensions release 55, with source and MIT notice included.
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
out="${3:?output directory required}"
uuid=clipboard-history@alexsaveau.dev
archive="$work/clipboard-history-v55.zip"
stage="$work/clipboard-stage"
curl -fsSL --retry 3 --max-time 180 "https://extensions.gnome.org/download-extension/$uuid.shell-extension.zip?version_tag=78822" -o "$archive"
echo "2d4c88eede23cae1ae5c968cb245292e8f18834c71b8c1789434a9e39661ab86  $archive" | sha256sum -c
mkdir -p "$stage"
python3 -m zipfile -e "$archive" "$stage"
python3 - "$stage/metadata.json" <<'PY'
import json, sys
m = json.load(open(sys.argv[1]))
assert m["uuid"] == "clipboard-history@alexsaveau.dev"
assert m["version"] == 55 and "50" in m["shell-version"]
PY
test -s "$stage/LICENSE"
python3 build/configure-clipboard.py "$stage"
python3 build/configure-clipboard-notch.py "$stage"
node tests/clipboard-notch-bridge-gate.mjs "$stage/extension.js"
node tests/clipboard-policy-gate.mjs "$stage/extension.js"
cp image/ubuntu/99_elvora_clipboard.gschema.override "$stage/schemas/"
glib-compile-schemas --strict "$stage/schemas"
sudo install -d "$root/usr/share/gnome-shell/extensions/$uuid"
sudo cp -a "$stage/." "$root/usr/share/gnome-shell/extensions/$uuid/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/$uuid"
sudo install -Dm644 "$stage/LICENSE" "$root/usr/share/doc/elvora-clipboard-history/COPYING"
printf '%s\n' 'https://github.com/SUPERCILEX/gnome-clipboard-history' \
  "https://extensions.gnome.org/download-extension/$uuid.shell-extension.zip?version_tag=78822" \
  'Reviewed v55; Elvora adds default preferences, explicit left placement and small privacy fixes.' | sudo tee "$root/usr/share/doc/elvora-clipboard-history/SOURCE" >/dev/null
sudo install -Dm644 image/ubuntu/clipboard-privacy.txt "$root/usr/share/doc/elvora-clipboard-history/PRIVACY"
cp "$archive" build/configure-clipboard.py build/configure-clipboard-notch.py image/ubuntu/99_elvora_clipboard.gschema.override "$out/"
echo ELVORA_CLIPBOARD_INSTALLED
