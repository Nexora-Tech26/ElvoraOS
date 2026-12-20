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
