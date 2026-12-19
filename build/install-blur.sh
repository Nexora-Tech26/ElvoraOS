#!/usr/bin/env bash
# Build the pinned upstream release without root privileges, then stage it into the ISO.
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
out="${3:?output directory required}"
revision=e4ab0c0ae49c5cbf9b2e60984fb59c4bf4b88451
archive="$work/blur-my-shell-$revision.tar.gz"
source="$work/blur-my-shell-$revision"
stage="$work/blur-stage"
curl --fail --location --retry 3 --max-time 180 \
  "https://codeload.github.com/aunetx/blur-my-shell/tar.gz/$revision" -o "$archive"
tar -xzf "$archive" -C "$work"
python3 - "$source/metadata.json" <<'PY'
import json, sys
m = json.load(open(sys.argv[1]))
assert m["uuid"] == "blur-my-shell@aunetx"
assert m["version"] == 80 and "50" in m["shell-version"]
PY
test -s "$source/LICENSE"
make -C "$source" build
make -C "$source" install PREFIX=/usr DESTDIR="$stage"
sudo cp -a "$stage/usr/." "$root/usr/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/blur-my-shell@aunetx"
sudo chown root:root "$root/usr/share/glib-2.0/schemas/org.gnome.shell.extensions.blur-my-shell.gschema.xml"
sudo install -d "$root/usr/share/doc/elvora-blur-my-shell"
sudo install -m644 "$source/LICENSE" "$root/usr/share/doc/elvora-blur-my-shell/COPYING"
printf '%s\n' "https://github.com/aunetx/blur-my-shell/tree/$revision" \
  "https://codeload.github.com/aunetx/blur-my-shell/tar.gz/$revision" \
  'Unmodified upstream v80; GPL-3.0-or-later.' | sudo tee "$root/usr/share/doc/elvora-blur-my-shell/SOURCE" >/dev/null
# Supply the corresponding upstream source alongside the ISO artifact.
cp "$archive" "$out/"
echo ELVORA_BLUR_INSTALLED
