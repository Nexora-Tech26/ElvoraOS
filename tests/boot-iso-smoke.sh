#!/usr/bin/env bash
# Run separate firmware paths against exactly the same generated ISO.
set -euo pipefail
export LC_ALL=C
iso=$(realpath "$1")
xorriso -indev "$iso" -report_el_torito plain -report_system_area plain 2>&1 | tee boot-layout.txt
grep -E 'El Torito boot img.*BIOS' boot-layout.txt
grep -E 'El Torito boot img.*UEFI' boot-layout.txt
grep -E 'GPT partition name.*Appended2|GPT type GUID.*28732ac11ff8d211ba4b00a0c93ec93b' boot-layout.txt
code=/usr/share/OVMF/OVMF_CODE_4M.fd
vars=/usr/share/OVMF/OVMF_VARS_4M.fd
if [[ ! -f $code || ! -f $vars ]]; then
    code=/usr/share/OVMF/OVMF_CODE.fd
    vars=/usr/share/OVMF/OVMF_VARS.fd
fi
test -f "$code" && test -f "$vars"
state=$(mktemp -d)
pid=
cleanup() {
    if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
    rm -rf "$state"
}
trap cleanup EXIT
smoke() {
    local mode=$1
    shift
    local log="boot-$mode-serial.log"
    qemu-system-x86_64 -machine q35,smm=on -m 4096 -smp 2 -display none \
        -serial "file:$log" -no-reboot "$@" > "boot-$mode-qemu.log" 2>&1 &
    pid=$!
    local firmware=uefi
    [[ $mode != bios ]] || firmware=bios
    local marker="ELVORA_LIVE_ROOT_OK firmware=$firmware"
    [[ $mode != secure-boot ]] || marker="$marker secure_boot=enabled"
    for ((i=0;i<60;i++)); do
        if grep -Fq "$marker" "$log" 2>/dev/null; then
            echo "ELVORA_BOOT_OK: $mode"
            kill "$pid" 2>/dev/null || true
            wait "$pid" 2>/dev/null || true
            pid=
            return 0
        fi
        if ! kill -0 "$pid" 2>/dev/null; then break; fi
        sleep 5
    done
    cat "$log" "boot-$mode-qemu.log" 2>/dev/null || true
    echo "ELVORA_BOOT_FAIL: $mode" >&2
    return 1
}
smoke bios -cdrom "$iso" -boot d
for mode in uefi-cd uefi-disk; do
    cp "$vars" "$state/$mode.fd"
    args=(-drive "if=pflash,format=raw,readonly=on,file=$code" -drive "if=pflash,format=raw,file=$state/$mode.fd")
    if [[ $mode == uefi-cd ]]; then
        smoke "$mode" "${args[@]}" -cdrom "$iso" -boot d
    else
        smoke "$mode" "${args[@]}" -drive "if=virtio,format=raw,readonly=on,file=$iso" -boot c
    fi
done

# Enroll ONLY the ephemeral build certificate into a disposable VM varstore.
# This never accesses the host's EFI variables.
secure_code=/usr/share/OVMF/OVMF_CODE_4M.secboot.fd
test -f "$secure_code"
test -f secureboot-development.pem
guid=9fe91075-03e1-4c79-9a9c-a0a871563510
virt-fw-vars --input /usr/share/OVMF/OVMF_VARS_4M.fd --output "$state/secure.fd" \
    --set-pk "$guid" secureboot-development.pem --add-kek "$guid" secureboot-development.pem \
    --add-db "$guid" secureboot-development.pem --secure-boot
smoke secure-boot -global driver=cfi.pflash01,property=secure,value=on \
    -drive "if=pflash,format=raw,readonly=on,file=$secure_code" \
    -drive "if=pflash,format=raw,file=$state/secure.fd" -cdrom "$iso" -boot d
