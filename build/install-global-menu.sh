#!/usr/bin/env bash
# Install reviewed Orbit Global Menu v1.1.4 and its D-Bus daemon from pinned source.
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
out="${3:?output directory required}"
uuid=global-menu@unmade.space
revision=a01aa27702ef6323d6b65113cbdef946ee5a161b
archive="$work/orbit-global-menu-1.1.4.zip"
source_archive="$work/orbit-global-menu-$revision.tar.gz"
source="$work/orbit-global-menu-$revision"
stage="$work/orbit-stage"
curl -fsSL --retry 3 --max-time 180 "https://extensions.gnome.org/download-extension/$uuid.shell-extension.zip?version_tag=77688" -o "$archive"
curl -fsSL --retry 3 --max-time 180 "https://codeload.github.com/Unmade760/orbit-global-menu/tar.gz/$revision" -o "$source_archive"
echo "d74de95ddee17eb79c792d4d96a48c0cdb9936b25ee22fc2dbb156281dc43261  $archive" | sha256sum -c
echo "e0d8ffda3fb08329ba317f03d89c209095b7322881a23a931e11906ad765234c  $source_archive" | sha256sum -c
mkdir -p "$stage"
python3 -m zipfile -e "$archive" "$stage"
tar -xzf "$source_archive" -C "$work"
python3 - "$stage/metadata.json" "$source/$uuid/metadata.json" <<'PY'
import json, sys
release, source = (json.load(open(p)) for p in sys.argv[1:])
assert release["uuid"] == source["uuid"] == "global-menu@unmade.space"
assert release["version"] == 5
assert release["version-name"] == source["version-name"] == "1.1.4"
assert release["shell-version"] == source["shell-version"] and "50" in release["shell-version"]
PY
cmp "$stage/extension.js" "$source/$uuid/extension.js"
cmp "$stage/panelBar.js" "$source/$uuid/panelBar.js"
cmp "$stage/menuBarButton.js" "$source/$uuid/menuBarButton.js"
cmp "$stage/schemas/org.gnome.shell.extensions.global-menu.gschema.xml" "$source/$uuid/schemas/org.gnome.shell.extensions.global-menu.gschema.xml"
python3 build/configure-global-menu.py "$stage"
python3 build/configure-global-menu-frame.py "$stage"
cp image/ubuntu/99_elvora_global_menu.gschema.override "$stage/schemas/"
glib-compile-schemas --strict "$stage/schemas"
sudo install -d "$root/usr/share/gnome-shell/extensions/$uuid" "$root/usr/lib/python3/dist-packages"
sudo cp -a "$stage/." "$root/usr/share/gnome-shell/extensions/$uuid/"
sudo cp -a "$source/globalmenu" "$root/usr/lib/python3/dist-packages/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/$uuid" "$root/usr/lib/python3/dist-packages/globalmenu"
sudo install -Dm755 image/ubuntu/global-menu-launcher "$root/usr/bin/global-menu"
sudo install -Dm644 "$source/LICENSE.txt" "$root/usr/share/doc/elvora-global-menu/COPYING"
printf '%s\n' "https://github.com/Unmade760/orbit-global-menu/tree/$revision" \
  "https://extensions.gnome.org/extension/11414/global-menu/" \
  'Reviewed v1.1.4; Elvora integrates the provider model with its frame, preserves native fallback and rejects stale window requests.' | sudo tee "$root/usr/share/doc/elvora-global-menu/SOURCE" >/dev/null
# Do not inject appmenu-gtk3-module globally or force XWayland.
cp "$source_archive" build/configure-global-menu.py build/configure-global-menu-frame.py image/ubuntu/99_elvora_global_menu.gschema.override image/ubuntu/global-menu-launcher "$out/"
echo ELVORA_GLOBAL_MENU_INSTALLED
