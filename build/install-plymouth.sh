#!/usr/bin/env bash
# Install a branded two-step theme with the distribution's prompt renderer.
set -euo pipefail
[[ $# == 2 ]] || { echo "Usage: $0 ROOT OUTPUT" >&2; exit 2; }
root=$1 out=$2
src=image/ubuntu/boot/plymouth
base="$root/usr/share/plymouth/themes"
theme="$base/elvora"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
rsvg-convert -w 72 -h 72 -o "$work/watermark.png" "$src/watermark.svg"
python3 build/generate-plymouth-frames.py "$work/frames"
sudo install -d "$theme"
sudo install -Dm755 image/ubuntu/boot/elvora-recovery "$root/usr/local/bin/elvora-recovery"
sudo install -Dm644 image/ubuntu/boot/elvora-recovery-banner.service "$root/usr/lib/systemd/system/elvora-recovery-banner.service"
sudo chroot "$root" systemctl enable elvora-recovery-banner.service
sudo chroot "$root" /usr/local/bin/elvora-recovery --banner | grep -F 'ElvoraOS | Recovery' 
# Reuse the packaged GPL-compatible spinner assets, including entry fields,
# lock icons and bullets for future encrypted-volume password prompts.
sudo cp -a "$base/spinner/"*.png "$theme/"
# Keep native password/dialog assets, replace only the spinner sequence.
sudo find "$theme" -maxdepth 1 -type f -name 'throbber-*.png' -delete
sudo install -m644 "$work/frames/"throbber-*.png "$theme/"
test "$(find "$theme" -maxdepth 1 -name 'throbber-*.png' | wc -l)" -eq 32
sudo install -m644 "$work/watermark.png" "$theme/watermark.png"
sudo install -m644 "$src/elvora.plymouth" "$theme/elvora.plymouth"
sudo install -Dm644 "$src/plymouthd.conf" "$root/etc/plymouth/plymouthd.conf"
sudo install -Dm755 image/ubuntu/boot/elvora-init-bottom "$root/etc/initramfs-tools/scripts/init-bottom/elvora-boot-marker"
sudo chroot "$root" update-alternatives --install /usr/share/plymouth/themes/default.plymouth default.plymouth /usr/share/plymouth/themes/elvora/elvora.plymouth 150
sudo chroot "$root" update-alternatives --set default.plymouth /usr/share/plymouth/themes/elvora/elvora.plymouth
# Rebuild after casper, kernel and theme installation and before copying initrd.
sudo chroot "$root" update-initramfs -u -k all
kernel=$(find "$root/boot" -name 'vmlinuz-*' | sort -V | tail -1)
test -n "$kernel"
initrd="$root/boot/initrd.img-${kernel##*vmlinuz-}"
sudo chroot "$root" lsinitramfs "/boot/${initrd##*/}" > "$out/plymouth-initramfs-files.txt"
for path in usr/share/fonts/truetype/elvora/ElvoraPixel-{Regular,Bold}.ttf usr/share/plymouth/themes/elvora/elvora.plymouth usr/share/plymouth/themes/elvora/watermark.png usr/share/plymouth/themes/elvora/throbber-0001.png usr/share/plymouth/themes/elvora/throbber-0032.png scripts/init-bottom/elvora-boot-marker; do
    grep -Fx "$path" "$out/plymouth-initramfs-files.txt"
done
grep -E '/plymouth/two-step\.so$' "$out/plymouth-initramfs-files.txt"
echo ELVORA_PLYMOUTH_INITRAMFS_OK
