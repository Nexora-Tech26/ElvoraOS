#!/usr/bin/env bash
# Reviewed GNOME Extensions release 36 (Kiwi Menu 1.6.8), pinned source.
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
out="${3:?output directory required}"
uuid=kiwimenu@kemma
revision=9cb445430b30f182fb2c7ec32cc4c027bc792c0e
archive="$work/kiwi-menu-1.6.8.zip"
source_archive="$work/kiwi-menu-$revision.tar.gz"
source="$work/kiwi-menu-$revision"
stage="$work/kiwi-menu-stage"
curl -fsSL --retry 3 --max-time 180 "https://extensions.gnome.org/download-extension/$uuid.shell-extension.zip?version_tag=77866" -o "$archive"
curl -fsSL --retry 3 --max-time 180 "https://codeload.github.com/kem-a/kiwi-menu/tar.gz/$revision" -o "$source_archive"
echo "a458d5229b2ea3dcaa8881c28c7b522a86904f80a6ae933398ef485e865f51e9  $archive" | sha256sum -c
echo "143d6eb28afe117ea2ecb82f60bfd5ce24e5ea404928441f12b617822ae7c270  $source_archive" | sha256sum -c
mkdir -p "$stage"
python3 -m zipfile -e "$archive" "$stage"
tar -xzf "$source_archive" -C "$work"
python3 - "$stage/metadata.json" "$source/metadata.json" <<'PY'
import json, sys
release, source = (json.load(open(p)) for p in sys.argv[1:])
assert release["uuid"] == source["uuid"] == "kiwimenu@kemma"
assert release["version"] == 36
assert release["version-name"] == source["version-name"] == "1.6.8"
assert release["shell-version"] == source["shell-version"] and "50" in release["shell-version"]
PY
cmp "$stage/extension.js" "$source/extension.js"
cmp "$stage/schemas/org.gnome.shell.extensions.kiwimenu.gschema.xml" "$source/schemas/org.gnome.shell.extensions.kiwimenu.gschema.xml"
for folder in src app icons; do diff -qr "$source/$folder" "$stage/$folder"; done
python3 build/configure-kiwi.py "$stage" image/ubuntu/elvora-menu-symbolic.svg
cp image/ubuntu/99_elvora_kiwi.gschema.override "$stage/schemas/"
glib-compile-schemas --strict "$stage/schemas"
sudo install -d "$root/usr/share/gnome-shell/extensions/$uuid"
sudo cp -a "$stage/." "$root/usr/share/gnome-shell/extensions/$uuid/"
sudo chown -R root:root "$root/usr/share/gnome-shell/extensions/$uuid"
sudo install -Dm644 "$source/LICENSE" "$root/usr/share/doc/elvora-kiwi-menu/COPYING"
printf '%s\n' "https://github.com/kem-a/kiwi-menu/tree/$revision" \
  "https://extensions.gnome.org/extension/8697/kiwi-menu/" \
  'Reviewed v1.6.8; Elvora adds menu glyph, product labels and preference defaults.' | sudo tee "$root/usr/share/doc/elvora-kiwi-menu/SOURCE" >/dev/null
cp "$source_archive" "$out/"
cp build/configure-kiwi.py image/ubuntu/elvora-menu-symbolic.svg image/ubuntu/99_elvora_kiwi.gschema.override "$out/"
echo ELVORA_KIWI_MENU_INSTALLED
