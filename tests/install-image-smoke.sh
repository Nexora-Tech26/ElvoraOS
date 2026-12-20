#!/usr/bin/env bash
# Boot a disposable, freshly populated VM disk, never a host drive.
set -euo pipefail
iso=$(realpath "$1")
repo=$(cd "$(dirname "$0")/.." && pwd)
out=$(dirname "$iso")
tmp=$(mktemp -d)
pid=
cleanup() {
    if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
    sudo rm -rf "$tmp"
}
trap cleanup EXIT
xorriso -osirrox on -indev "$iso" -extract /casper/filesystem.squashfs "$tmp/root.squashfs"
sudo unshare --mount --propagation private bash "$repo/image/ubuntu/installer/elvora-install-image" --create-new-image "$tmp/root.squashfs" "$tmp/installed.img" | tee "$out/installer-engine-gate.txt"
grep -Fx ELVORA_INSTALL_IMAGE_OK "$out/installer-engine-gate.txt"
sudo chmod 644 "$tmp/installed.img"
cp /usr/share/OVMF/OVMF_VARS_4M.fd "$tmp/vars.fd"
qemu-system-x86_64 -machine q35 -m 4096 -smp 2 -display none -serial "file:$out/installed-boot-serial.log" -no-reboot \
    -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
    -drive "if=pflash,format=raw,file=$tmp/vars.fd" \
    -drive "if=virtio,format=raw,file=$tmp/installed.img,snapshot=on" -boot c > "$out/installed-boot-qemu.log" 2>&1 &
pid=$!
for ((i=0;i<120;i++)); do
    if grep -Fq ELVORA_INSTALLED_ROOT_OK "$out/installed-boot-serial.log" 2>/dev/null; then
        echo ELVORA_INSTALLED_VM_BOOT_OK | tee -a "$out/installer-engine-gate.txt"
        exit 0
    fi
    kill -0 "$pid" 2>/dev/null || break
    sleep 5
done
cat "$out/installed-boot-serial.log" "$out/installed-boot-qemu.log" 2>/dev/null || true
exit 1
