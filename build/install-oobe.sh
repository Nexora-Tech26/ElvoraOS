#!/usr/bin/env bash
set -euo pipefail
[[ $# == 1 ]] || exit 2
root=$1
base=image/ubuntu/oobe
sudo install -Dm644 "$base/elvora_oobe.py" "$root/usr/lib/python3/dist-packages/elvora_oobe.py"
sudo install -Dm755 "$base/elvora-welcome" "$root/usr/local/bin/elvora-welcome"
sudo install -Dm644 "$base/org.elvora.Welcome.desktop" "$root/usr/share/applications/org.elvora.Welcome.desktop"
sudo install -Dm644 "$base/elvora-first-login.desktop" "$root/etc/xdg/autostart/elvora-first-login.desktop"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-welcome /usr/lib/python3/dist-packages/elvora_oobe.py
sudo install -Dm755 "$base/elvora-live-welcome" "$root/usr/local/bin/elvora-live-welcome"
sudo install -Dm644 "$base/elvora-live-welcome.desktop" "$root/etc/xdg/autostart/elvora-live-welcome.desktop"
