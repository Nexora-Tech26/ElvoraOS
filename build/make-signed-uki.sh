#!/usr/bin/env bash
# Development-only signing. Never use a persistent release key on a CI runner.
set -euo pipefail
umask 077
[[ $# == 5 ]] || { echo "Usage: $0 ROOT ISO_TREE WORK PUBLIC_OUTPUT ARCH" >&2; exit 2; }
root=$1 iso=$2 work=$3 out=$4
export ELVORA_ARCH="$5"
source build/architecture.sh
private=$(mktemp -d "$work/secure-sign.XXXXXXXX")
trap 'rm -rf "$private"' EXIT
signed="$work/signed-efi"
mkdir -p "$signed" "$iso/boot/secureboot"
cert="$private/development.pem"
key="$private/development.key"
openssl req -new -x509 -newkey rsa:3072 -sha256 -nodes -days 365 \
    -subj '/CN=Elvora OS ephemeral development boot certificate/' \
    -keyout "$key" -out "$cert"
# Publish only the certificate. No private material or enrollment auth files.
install -m644 "$cert" "$out/secureboot-development.pem"
openssl x509 -in "$cert" -outform DER -out "$private/development.cer"
install -m644 "$private/development.cer" "$iso/boot/secureboot/development.cer"
openssl x509 -in "$cert" -noout -fingerprint -sha256 > "$out/secureboot-fingerprint.txt"
ukify=$(command -v ukify || true)
[[ -n "$ukify" ]] || ukify=/usr/lib/systemd/ukify
test -x "$ukify"
stub="$root/usr/lib/systemd/boot/efi/linux${efi_arch}.efi.stub"
boot="$root/usr/lib/systemd/boot/efi/systemd-boot${efi_arch}.efi"
test -s "$stub" && test -s "$boot"
sbsign --key "$key" --cert "$cert" --output "$signed/boot-manager.efi" "$boot"
sbverify --cert "$cert" "$signed/boot-manager.efi"
kernel=$(find "$root/boot" -name 'vmlinuz-*' | sort -V | tail -1)
test -n "$kernel"
for mode in live safe; do
    option=DEFAULT_OPTIONS
    [[ "$mode" != safe ]] || option=SAFE_OPTIONS
    cmdline=$(python3 -c 'import runpy,sys; print(runpy.run_path("build/stage-efi.py")["boot_options"](sys.argv[1], sys.argv[2] == "SAFE_OPTIONS"))' "$arch" "$option")
    "$ukify" build --stub="$stub" --linux="$iso/casper/vmlinuz" --initrd="$iso/casper/initrd" \
        --cmdline="$cmdline" --os-release="@$root/usr/lib/os-release" --uname="${kernel##*vmlinuz-}" \
        --output="$private/$mode.efi"
    sbsign --key "$key" --cert "$cert" --output "$signed/elvora-$mode.efi" "$private/$mode.efi"
    sbverify --cert "$cert" "$signed/elvora-$mode.efi"
    python3 build/validate-uki.py --uki "$signed/elvora-$mode.efi" \
        --kernel "$iso/casper/vmlinuz" --initrd "$iso/casper/initrd" --cmdline "$cmdline" \
        --tamper-copy "$private/tampered.efi"
    if sbverify --cert "$cert" "$private/tampered.efi"; then
        echo "ERROR: tampered UKI unexpectedly verified" >&2
        exit 1
    fi
    echo "ELVORA_SECURE_BOOT_SIGNATURE_OK: $mode; tampered image rejected"
    rm -f "$private/tampered.efi" "$private/$mode.efi"
done
# trap removes the private key even on error; work cleanup is an additional guard.
