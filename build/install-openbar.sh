#!/usr/bin/env bash
# Install the pinned GNOME 50 community port (upstream PR 172).
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
out="${3:?output directory required}"
revision=a08abfc33d1511c2fa5897c910eea6298462f2b7
archive="$work/openbar-$revision.tar.gz"
source="$work/openbar-$revision"
stage="$work/openbar-stage"
uuid=openbar@neuromorph
curl --fail --location --retry 3 --max-time 180 \
  "https://codeload.github.com/jasonpiedrasantasdk/openbar/tar.gz/$revision" -o "$archive"
echo "dfabded7153bc4d885f08aeb4382a000dea127fadd43c14b1e0d284670540d29  $archive" | sha256sum -c
tar -xzf "$archive" -C "$work"
# The port's updated files are at the repository root; the nested directory
# is the old GNOME 49 copy. Do not mix the two.
python3 - "$source/metadata.json" <<'PY'
import json, sys
m = json.load(open(sys.argv[1]))
assert m["uuid"] == "openbar@neuromorph"
assert m["version"] == 50 and "50" in m["shell-version"]
PY
mkdir -p "$stage/schemas"
cp "$source/"{metadata.json,extension.js,autothemes.js,prefs.js,prefs.css,quantize.js,stylesheets.js,utils.js,LICENSE} "$stage/"
cp -a "$source/media" "$stage/"
cp "$source/schemas/"*.gschema.xml "$stage/schemas/"
cp image/ubuntu/99_elvora_openbar.gschema.override "$stage/schemas/"
glib-compile-schemas --strict "$stage/schemas"
test -s "$stage/schemas/gschemas.compiled"
test -d "$stage/media/assets"
sudo install -d "$root/usr/share/gnome-shell/extensions/$uuid"
sudo cp -a "$stage/." "$root/usr/share/gnome-shell/extensions/$uuid/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/$uuid"
sudo install -Dm644 "$source/LICENSE" "$root/usr/share/doc/elvora-openbar/COPYING"
printf '%s\n' "https://github.com/jasonpiedrasantasdk/openbar/tree/$revision" \
  "https://github.com/neuromorph/openbar/pull/172" \
  'Community GNOME 50 port; ElvoraOS adds only GSettings defaults.' | sudo tee "$root/usr/share/doc/elvora-openbar/SOURCE" >/dev/null
cp "$archive" "$out/"
cp image/ubuntu/99_elvora_openbar.gschema.override "$out/"
echo ELVORA_OPENBAR_INSTALLED
