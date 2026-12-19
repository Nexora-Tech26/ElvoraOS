#!/usr/bin/env bash
# Install the upstream Hatter theme as data, without executing upstream scripts.
set -euo pipefail
root="${1:?root filesystem required}"
work="${2:?temporary directory required}"
revision=d02b67beb8b5a1aceb416232038378aa81e966bb
archive="$work/hatter-source.tar.gz"
source="$work/Hatter-$revision"
curl --fail --location --retry 3 --max-time 600 \
  "https://codeload.github.com/Mibea/Hatter/tar.gz/$revision" -o "$archive"
tar -xzf "$archive" -C "$work" -- "Hatter-$revision/Hatter" "Hatter-$revision/COPYING" "Hatter-$revision/AUTHORS"
test -f "$source/Hatter/index.theme"
grep -Fx 'Name=Hatter' "$source/Hatter/index.theme"
grep -Fx 'Inherits=Adwaita,hicolor' "$source/Hatter/index.theme"
test -s "$source/Hatter/scalable/apps/org.gnome.Nautilus.svg"
sudo install -d "$root/usr/share/icons" "$root/usr/share/doc/elvora-hatter"
sudo cp -a "$source/Hatter" "$root/usr/share/icons/"
sudo chown -R root:root "$root/usr/share/icons/Hatter"
sudo install -m644 "$source/COPYING" "$root/usr/share/doc/elvora-hatter/COPYING"
sudo install -m644 "$source/AUTHORS" "$root/usr/share/doc/elvora-hatter/AUTHORS"
printf '%s\n' "https://github.com/Mibea/Hatter/tree/$revision" \
  "https://codeload.github.com/Mibea/Hatter/tar.gz/$revision" \
  'Unmodified upstream Hatter icon assets; GPL-3.0.' | sudo tee "$root/usr/share/doc/elvora-hatter/SOURCE" >/dev/null
sudo chroot "$root" gtk-update-icon-cache -f /usr/share/icons/Hatter
echo ELVORA_HATTER_INSTALLED
