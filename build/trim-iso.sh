#!/usr/bin/env bash
set -euo pipefail
[[ $# == 3 ]] || exit 2
root=$1 out=$2 arch=$3
base=image/ubuntu/slim
sudo install -Dm755 "$base/elvora-install-office" "$root/usr/local/bin/elvora-install-office"
sudo install -Dm755 "$base/elvora-restore-firmware" "$root/usr/local/bin/elvora-restore-firmware"
if [[ $arch == amd64 ]]; then
    sudo install -Dm755 "$base/elvora-slim-firmware.py" "$root/tmp/elvora-slim-firmware.py"
    sudo chroot "$root" python3 /tmp/elvora-slim-firmware.py | tee "$out/optional-firmware.json"
    sudo rm "$root/tmp/elvora-slim-firmware.py"
fi
# Retain licenses and language data. Use XZ for the initramfs without limiting
# module coverage to the runner's hardware (MODULES=most remains unchanged).
sudo mkdir -p "$root/etc/initramfs-tools/conf.d"
printf 'COMPRESS=xz\n' | sudo tee "$root/etc/initramfs-tools/conf.d/elvora-compression" >/dev/null
sudo chroot "$root" update-initramfs -u -k all
# The final compressed initramfs, not just the pre-trim copy, must retain
# the whole branding pipeline and the native password prompt renderer.
kernel=$(find "$root/boot" -name 'vmlinuz-*' | sort -V | tail -1)
test -n "$kernel"
sudo chroot "$root" lsinitramfs "/boot/initrd.img-${kernel##*vmlinuz-}" > "$out/plymouth-final-initramfs-files.txt"
for path in usr/share/plymouth/themes/elvora/elvora.plymouth usr/share/plymouth/themes/elvora/watermark.png usr/share/plymouth/themes/elvora/throbber-0001.png usr/share/plymouth/themes/elvora/throbber-0032.png scripts/init-bottom/elvora-boot-marker; do
    grep -Fx "$path" "$out/plymouth-final-initramfs-files.txt"
done
grep -E '/plymouth/two-step\.so$' "$out/plymouth-final-initramfs-files.txt"
test "$(grep -Ec '^usr/share/plymouth/themes/elvora/throbber-[0-9]{4}\.png$' "$out/plymouth-final-initramfs-files.txt")" -eq 32
