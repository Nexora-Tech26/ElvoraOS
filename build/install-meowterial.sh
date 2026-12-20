#!/usr/bin/env bash
# Install the author's versioned bundle before the live image is packed.
set -euo pipefail
root="${1:?root required}"
work="${2:?work required}"
out="${3:?output required}"
uuid='meowterialyou@supsugam.github.com'
asset="$uuid.shell-extension.zip"
base='https://github.com/supSugam/MeowterialYou/releases/download/v1.0.0'
stage="$work/meowterial-stage"
curl -fsSL --retry 3 --connect-timeout 15 --max-time 180 "$base/$asset" -o "$work/$asset"
curl -fsSL --retry 3 --connect-timeout 15 --max-time 60 "$base/$asset.sha256" -o "$work/$asset.sha256"
expected="$(awk 'NR==1 {print $1}' "$work/$asset.sha256")"
[[ "$expected" =~ ^[a-fA-F0-9]{64}$ ]]
printf '%s  %s\n' "$expected" "$work/$asset" | sha256sum -c
mkdir -p "$stage"
python3 - "$work/$asset" "$stage" <<'PY2'
import json, sys, zipfile
from pathlib import PurePosixPath
with zipfile.ZipFile(sys.argv[1]) as z:
    for name in z.namelist():
        path = PurePosixPath(name)
        assert not path.is_absolute() and ".." not in path.parts
    m = json.loads(z.read("metadata.json"))
    assert m["uuid"] == "meowterialyou@supsugam.github.com"
    assert m["version"] == 1 and m["version-name"] == "1.0.0" and "50" in m["shell-version"]
    z.extractall(sys.argv[2])
PY2
test -s "$stage/extension.js"
test -s "$stage/prefs.js"
cp image/ubuntu/99_elvora_meowterial.gschema.override "$stage/schemas/"
glib-compile-schemas --strict "$stage/schemas"
sudo install -d "$root/usr/share/gnome-shell/extensions/$uuid"
sudo cp -a "$stage/." "$root/usr/share/gnome-shell/extensions/$uuid/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/$uuid"
sudo install -Dm644 "$work/$asset.sha256" "$root/usr/share/doc/elvora-meowterial/SHA256SUMS"
printf '%s\n' "$base/$asset" 'Upstream: https://github.com/supSugam/MeowterialYou/tree/v1.0.0' | sudo tee "$root/usr/share/doc/elvora-meowterial/SOURCE" >/dev/null
cp "$work/$asset.sha256" "$out/"
echo ELVORA_MEOWTERIAL_INSTALLED
