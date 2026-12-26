#!/usr/bin/env bash
set -euo pipefail
[[ $# == 2 ]] || exit 2
root=$1 out=$2 base=image/ubuntu/app-suite
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ubuntu-drivers-common python3-apt mesa-utils mesa-vulkan-drivers vulkan-tools pciutils usbutils bluez libspa-0.2-bluetooth pipewire-pulse alsa-utils udisks2 util-linux
sudo chroot "$root" systemctl enable bluetooth
sudo install -Dm644 "$base/elvora_drivers.py" "$root/usr/lib/python3/dist-packages/elvora_drivers.py"
sudo install -Dm755 "$base/elvora-hardware-scan" "$root/usr/local/bin/elvora-hardware-scan"
sudo install -Dm644 "$base/elvora-hardware-scan.desktop" "$root/etc/xdg/autostart/elvora-hardware-scan.desktop"
sudo install -Dm644 "$base/elvora_tools.py" "$root/usr/lib/python3/dist-packages/elvora_tools.py"
sudo install -Dm644 "$base/elvora_power.py" "$root/usr/lib/python3/dist-packages/elvora_power.py"
sudo install -Dm644 "$base/elvora_cleanup.py" "$root/usr/lib/python3/dist-packages/elvora_cleanup.py"
sudo install -Dm644 "$base/elvora_manager.py" "$root/usr/lib/python3/dist-packages/elvora_manager.py"
sudo install -Dm755 "$base/elvora-manager" "$root/usr/local/bin/elvora-manager"
sudo install -Dm644 "$base/org.elvora.Manager.desktop" "$root/usr/share/applications/org.elvora.Manager.desktop"
sudo install -Dm755 "$base/elvora-utilities" "$root/usr/local/bin/elvora-utilities"
sudo install -Dm644 "$base/org.elvora.Utilities.desktop" "$root/usr/share/applications/org.elvora.Utilities.desktop"
sudo install -Dm755 "$base/nautilus-checksum" "$root/etc/skel/.local/share/nautilus/scripts/Verify SHA-256"
sudo install -Dm755 "$base/nautilus-compare" "$root/etc/skel/.local/share/nautilus/scripts/Compare text files"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-hardware-scan /usr/lib/python3/dist-packages/elvora_drivers.py /usr/local/bin/elvora-utilities /usr/lib/python3/dist-packages/elvora_tools.py
# Opt-in native features only. Schema keys vary with the installed GNOME release.
override="$root/usr/share/glib-2.0/schemas/99_elvora_app_suite.gschema.override"
if sudo chroot "$root" env GSETTINGS_BACKEND=memory gsettings list-schemas | grep -Fx 'org.gnome.TextEditor' >/dev/null; then
  printf '[org.gnome.TextEditor]\n' | sudo tee "$override" >/dev/null
  for key in show-line-numbers highlight-current-line; do
    if sudo chroot "$root" env GSETTINGS_BACKEND=memory gsettings range org.gnome.TextEditor "$key" 2>/dev/null | grep -Fxq 'type b'; then
      printf '%s=true\n' "$key" | sudo tee -a "$override" >/dev/null
    fi
  done
fi
# No driver installation or GPU detection against the build host.
echo 'Hardware will be detected at application runtime on the target computer.' > "$out/hardware-policy.txt"
sudo install -Dm644 "$base/elvora_usb.py" "$root/usr/lib/python3/dist-packages/elvora_usb.py"
sudo install -Dm755 "$base/elvora-boot-creator" "$root/usr/local/bin/elvora-boot-creator"
sudo install -Dm644 "$base/org.elvora.BootCreator.desktop" "$root/usr/share/applications/org.elvora.BootCreator.desktop"
