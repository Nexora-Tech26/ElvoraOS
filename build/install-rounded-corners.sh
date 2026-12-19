#!/usr/bin/env bash
# GNOME Extensions reviewed v25 (GNOME 50); opt-in at runtime.
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
out="${3:?output directory required}"
uuid=rounded-window-corners@fxgn
revision=fa9647d7c97368d0700d3b69c129351f36ef6a51
archive="$work/rounded-window-corners-v25.zip"
source_archive="$work/rounded-window-corners-$revision.tar.gz"
source="$work/rounded-window-corners-$revision"
stage="$work/rounded-corners-stage"
curl -fsSL --retry 3 --max-time 180 "https://extensions.gnome.org/download-extension/$uuid.shell-extension.zip?version_tag=73032" -o "$archive"
curl -fsSL --retry 3 --max-time 180 "https://codeload.github.com/flexagoon/rounded-window-corners/tar.gz/$revision" -o "$source_archive"
echo "648c9f30ed3b1489fbfd1f63437fe9d8520857f0644c08774a23f369a0f531b3  $archive" | sha256sum -c
echo "0cff7e5171f31d00870fc38b471618834a216e1e5bbae2cac4a507a6565fc8d8  $source_archive" | sha256sum -c
mkdir -p "$stage"
python3 -m zipfile -e "$archive" "$stage"
tar -xzf "$source_archive" -C "$work"
python3 - "$stage/metadata.json" "$source/resources/metadata.json" <<'PY'
import json, sys
release, source = (json.load(open(p)) for p in sys.argv[1:])
assert release["uuid"] == source["uuid"] == "rounded-window-corners@fxgn"
assert release["version"] == 25 and "50" in release["shell-version"]
assert release["shell-version"] == source["shell-version"]
PY
cmp "$stage/schemas/org.gnome.shell.extensions.rounded-window-corners-reborn.gschema.xml" "$source/resources/schemas/org.gnome.shell.extensions.rounded-window-corners-reborn.gschema.xml"
glib-compile-schemas --strict "$stage/schemas"
sudo install -d "$root/usr/share/gnome-shell/extensions/$uuid"
sudo cp -a "$stage/." "$root/usr/share/gnome-shell/extensions/$uuid/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/$uuid"
sudo install -Dm644 "$source/LICENSE" "$root/usr/share/doc/elvora-rounded-corners/COPYING"
printf '%s\n' "https://github.com/flexagoon/rounded-window-corners/tree/$revision" \
  "https://extensions.gnome.org/extension/7048/rounded-window-corners-reborn/" \
  'Reviewed GNOME Extensions v25; disabled by default.' | sudo tee "$root/usr/share/doc/elvora-rounded-corners/SOURCE" >/dev/null
cp "$source_archive" "$out/"
echo ELVORA_ROUNDED_CORNERS_INSTALLED
