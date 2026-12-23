#!/usr/bin/env bash
# Boot a disposable, freshly populated VM disk, never a host drive.
set -euo pipefail
umask 077
[[ $# == 1 || ( $# == 2 && $2 == --encrypted ) ]] || exit 2
mode=plain
[[ ${2:-} != --encrypted ]] || mode=encrypted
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
python3 - "$tmp/account.json" <<'ACCOUNT'
import json, secrets, sys
with open(sys.argv[1], "w") as file:
    json.dump({"full_name": "Elvora VM Test", "username": "vmtester", "hostname": "elvora-vm", "password": secrets.token_hex(24)}, file)
ACCOUNT
printf '%s\n' '{"locale":"en_GB.UTF-8","timezone":"Europe/Warsaw","keyboard":"pl"}' > "$tmp/regional.json"
xorriso -osirrox on -indev "$iso" -extract /casper/filesystem.squashfs "$tmp/root.squashfs"
if [[ $mode == encrypted ]]; then
    python3 -c 'import secrets; print(secrets.token_hex(32), end="")' > "$tmp/password"
    sudo modprobe dm_crypt
    sudo unshare --mount --propagation private bash "$repo/image/ubuntu/installer/elvora-install-image" --create-encrypted-image "$tmp/root.squashfs" "$tmp/installed.img" "$tmp/password" "$tmp/recovery" --account-spec "$tmp/account.json" | tee "$out/installer-encryption-gate.txt"
    grep -Fx 'ELVORA_INSTALL_ENCRYPTION_OK luks2=1 recovery=1 header=1' "$out/installer-encryption-gate.txt"
    sudo chown "$(id -u):$(id -g)" "$tmp/recovery"
    test "$(stat -c '%a' "$tmp/recovery")" = 600
    sudo test -s "$tmp/recovery.luks-header"
    gate="$out/installer-encryption-gate.txt"
    serial="$out/installed-encrypted-boot-serial.log"
    qlog="$out/installed-encrypted-boot-qemu.log"
    serial_arg="unix:$tmp/serial.sock,server=on,wait=on"
else
    sudo unshare --mount --propagation private bash "$repo/image/ubuntu/installer/elvora-install-image" --create-new-image "$tmp/root.squashfs" "$tmp/installed.img" --account-spec "$tmp/account.json" --regional-spec "$tmp/regional.json" | tee "$out/installer-engine-gate.txt"
    gate="$out/installer-engine-gate.txt"
    grep -Fx ELVORA_INSTALL_REGION_OK "$gate"
    serial="$out/installed-boot-serial.log"
    qlog="$out/installed-boot-qemu.log"
    serial_arg="unix:$tmp/serial.sock,server=on,wait=on"
fi
grep -Fx ELVORA_INSTALL_IMAGE_OK "$gate"
grep -Fx ELVORA_INSTALL_ACCOUNT_OK "$gate"
if [[ $mode == encrypted ]]; then
    python3 "$repo/image/ubuntu/installer/elvora_install_progress.py" "$gate" --encrypted
else
    python3 "$repo/image/ubuntu/installer/elvora_install_progress.py" "$gate"
fi
sudo chmod 644 "$tmp/installed.img"
cp /usr/share/OVMF/OVMF_VARS_4M.fd "$tmp/vars.fd"
qemu-system-x86_64 -machine q35 -m 4096 -smp 2 -display none -serial "$serial_arg" -no-reboot \
    -drive if=pflash,format=raw,readonly=on,file=/usr/share/OVMF/OVMF_CODE_4M.fd \
    -drive "if=pflash,format=raw,file=$tmp/vars.fd" \
    -drive "if=virtio,format=raw,file=$tmp/installed.img,snapshot=on" -boot c > "$qlog" 2>&1 &
pid=$!
login_args=("$tmp/serial.sock" "$tmp/account.json" "$serial")
if [[ $mode == encrypted ]]; then
    login_args+=(--recovery "$tmp/recovery")
fi
python3 "$repo/tests/installed-login-serial.py" "${login_args[@]}"
grep -Fx ELVORA_VM_LOGIN_OK "$serial"
grep -Fx ELVORA_INSTALLED_ACCOUNT_BOOT_OK "$serial"
grep -Fx ELVORA_INSTALLED_OOBE_READY "$serial"
if [[ $mode == encrypted ]]; then
    echo ELVORA_INSTALLED_ENCRYPTED_VM_BOOT_OK | tee -a "$gate"
else
    echo ELVORA_INSTALLED_VM_BOOT_OK | tee -a "$gate"
fi
