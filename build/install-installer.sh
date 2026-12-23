#!/usr/bin/env bash
# Deploy the GTK preview and separate opt-in VM image engine.
set -euo pipefail
[[ $# == 1 ]] || { echo "Usage: $0 ROOT" >&2; exit 2; }
root=$1
base=image/ubuntu/installer
sudo install -Dm644 "$base/elvora_install_progress.py" "$root/usr/lib/python3/dist-packages/elvora_install_progress.py"
sudo install -Dm644 "$base/elvora_installer_model.py" "$root/usr/lib/python3/dist-packages/elvora_installer_model.py"
sudo install -Dm644 "$base/elvora_regions.py" "$root/usr/lib/python3/dist-packages/elvora_regions.py"
sudo install -Dm644 "$base/elvora_region_apply.py" "$root/usr/lib/python3/dist-packages/elvora_region_apply.py"
sudo install -Dm644 "$base/elvora_vm_target.py" "$root/usr/lib/python3/dist-packages/elvora_vm_target.py"
sudo install -Dm755 "$base/elvora-install-live-vm" "$root/usr/local/bin/elvora-install-live-vm"
sudo install -Dm644 "$base/elvora_account.py" "$root/usr/local/bin/elvora_account.py"
sudo install -Dm755 "$base/elvora-installer" "$root/usr/local/bin/elvora-installer"
sudo install -Dm755 "$base/elvora-install-image" "$root/usr/local/bin/elvora-install-image"
sudo chroot "$root" bash -n /usr/local/bin/elvora-install-image
sudo install -Dm644 "$base/org.elvora.Installer.desktop" "$root/usr/share/applications/org.elvora.Installer.desktop"
sudo chroot "$root" python3 -m py_compile /usr/lib/python3/dist-packages/elvora_install_progress.py /usr/local/bin/elvora-installer /usr/local/bin/elvora_account.py /usr/lib/python3/dist-packages/elvora_installer_model.py
sudo chroot "$root" test -x /usr/bin/lsblk
sudo chroot "$root" test -s /usr/share/zoneinfo/UTC
sudo chroot "$root" test -s /usr/share/zoneinfo/zone.tab
sudo chroot "$root" test -s /usr/share/zoneinfo/iso3166.tab
sudo chroot "$root" test -s /usr/share/i18n/SUPPORTED
sudo chroot "$root" python3 -m py_compile /usr/lib/python3/dist-packages/elvora_regions.py /usr/lib/python3/dist-packages/elvora_region_apply.py /usr/lib/python3/dist-packages/elvora_vm_target.py /usr/local/bin/elvora-install-live-vm

sudo install -Dm644 "$base/world-countries.json" "$root/usr/share/elvora/installer/world-countries.json"
sudo install -Dm644 "$base/elvora_extra_apps.py" "$root/usr/lib/python3/dist-packages/elvora_extra_apps.py"
sudo install -Dm755 "$base/elvora-install-selected-apps" "$root/usr/local/bin/elvora-install-selected-apps"
sudo install -Dm644 "$base/elvora-selected-apps.service" "$root/usr/lib/systemd/system/elvora-selected-apps.service"
