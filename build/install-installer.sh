#!/usr/bin/env bash
# Deploy the GTK preview and separate opt-in VM image engine.
set -euo pipefail
[[ $# == 1 ]] || { echo "Usage: $0 ROOT" >&2; exit 2; }
root=$1
base=image/ubuntu/installer
sudo install -Dm644 "$base/elvora_install_progress.py" "$root/usr/lib/python3/dist-packages/elvora_install_progress.py"
sudo install -Dm644 "$base/elvora_installer_model.py" "$root/usr/lib/python3/dist-packages/elvora_installer_model.py"
sudo install -Dm644 "$base/elvora_account.py" "$root/usr/local/bin/elvora_account.py"
sudo install -Dm755 "$base/elvora-installer" "$root/usr/local/bin/elvora-installer"
sudo install -Dm755 "$base/elvora-install-image" "$root/usr/local/bin/elvora-install-image"
sudo chroot "$root" bash -n /usr/local/bin/elvora-install-image
sudo install -Dm644 "$base/org.elvora.Installer.desktop" "$root/usr/share/applications/org.elvora.Installer.desktop"
sudo chroot "$root" python3 -m py_compile /usr/lib/python3/dist-packages/elvora_install_progress.py /usr/local/bin/elvora-installer /usr/local/bin/elvora_account.py /usr/lib/python3/dist-packages/elvora_installer_model.py
sudo chroot "$root" test -x /usr/bin/lsblk
sudo chroot "$root" test -s /usr/share/zoneinfo/UTC
