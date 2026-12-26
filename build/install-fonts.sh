#!/usr/bin/env bash
set -euo pipefail
root=$1
src=image/ubuntu/fonts
dir=/usr/share/fonts/truetype/elvora
sudo install -d "$root$dir"
sudo install -m644 "$src"/*.ttf "$root$dir/"
sudo install -Dm644 "$src/OFL.txt" "$root/usr/share/doc/elvora-fonts/OFL.txt"
sudo install -Dm644 "$src/00-elvora.conf" "$root/etc/fonts/conf.d/00-elvora.conf"
sudo install -Dm755 "$src/initramfs-hook" "$root/etc/initramfs-tools/hooks/elvora-fonts"
for version in 3 4; do
    file="$root/etc/gtk-$version.0/settings.ini"
    sudo mkdir -p "${file%/*}"
    if ! sudo grep -q '^\[Settings\]' "$file" 2>/dev/null; then
        printf '\n[Settings]\n' | sudo tee -a "$file" >/dev/null
    fi
    sudo sed -i -e '/^[[:space:]]*gtk-font-name[[:space:]]*=/d' -e '/^\[Settings\]/a gtk-font-name=Elvora Pixel 11' "$file"
done
sudo chroot "$root" fc-cache -f "$dir"
for pattern in 'sans\-serif:lang=pl' 'serif:lang=en' 'system\-ui' 'Elvora Pixel:bold'; do
    test "$(sudo chroot "$root" fc-match -f '%{family}' "$pattern")" = 'Elvora Pixel'
done
test "$(sudo chroot "$root" fc-match -f '%{family}' monospace)" = 'Elvora Pixel Mono'
