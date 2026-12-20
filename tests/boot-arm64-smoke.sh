#!/usr/bin/env bash
# Experimental AArch64 UEFI removable media smoke test; no host EFI writes.
set -euo pipefail
export LC_ALL=C
iso=$(realpath "$1")
xorriso -indev "$iso" -report_el_torito plain -report_system_area plain 2>&1 | tee boot-layout.txt
grep -E 'El Torito boot img.*UEFI' boot-layout.txt
! grep -E 'El Torito boot img.*BIOS' boot-layout.txt
test -f /usr/share/AAVMF/AAVMF_CODE.fd
test -f /usr/share/AAVMF/AAVMF_VARS.fd
state=$(mktemp -d)
pid=
cleanup() { if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; rm -rf "$state"; }
trap cleanup EXIT
cp /usr/share/AAVMF/AAVMF_VARS.fd "$state/vars.fd"
qemu-system-aarch64 -machine virt -cpu max -m 4096 -smp 2 -display none -serial file:boot-arm64-serial.log -no-reboot \
    -drive if=pflash,format=raw,readonly=on,file=/usr/share/AAVMF/AAVMF_CODE.fd \
    -drive "if=pflash,format=raw,file=$state/vars.fd" \
    -drive "if=none,id=live,format=raw,readonly=on,file=$iso" -device virtio-blk-pci,drive=live \
    > boot-arm64-qemu.log 2>&1 &
pid=$!
for ((i=0;i<180;i++)); do
    if grep -Fq 'ELVORA_LIVE_ROOT_OK firmware=uefi' boot-arm64-serial.log 2>/dev/null; then
        echo 'ELVORA_ARM64_UEFI_BOOT_OK'; exit 0
    fi
    kill -0 "$pid" 2>/dev/null || break
    sleep 5
done
cat boot-arm64-serial.log boot-arm64-qemu.log 2>/dev/null || true
exit 1
