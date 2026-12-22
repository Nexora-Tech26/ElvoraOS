#!/usr/bin/env bash
# Install a system-only GDM extension without replacing authentication code.
set -euo pipefail
[[ $# == 2 ]] || exit 2
root=$1 out=$2
uuid=elvora-greeter@nexora-tech26
for file in metadata.json extension.js stylesheet.css; do
    sudo install -Dm644 "image/ubuntu/extensions/$uuid/$file" "$root/usr/share/gnome-shell/extensions/$uuid/$file"
done
for file in foundation.mjs motion.mjs shapes.mjs part114-motion.mjs; do
    sudo install -Dm644 "image/ubuntu/material-expressive/$file" "$root/usr/share/gnome-shell/extensions/$uuid/$file"
done
sudo install -Dm644 image/ubuntu/gdm/90-elvora "$root/etc/dconf/db/gdm.d/90-elvora"
sudo mkdir -p "$root/etc/dconf/profile"
profile="$root/etc/dconf/profile/gdm"
if ! sudo test -f "$profile"; then
    printf '%s\n' user-db:user system-db:gdm | sudo tee "$profile" >/dev/null
    if sudo test -f "$root/usr/share/gdm/greeter-dconf-defaults"; then
        printf '%s\n' file-db:/usr/share/gdm/greeter-dconf-defaults | sudo tee -a "$profile" >/dev/null
    fi
elif ! sudo grep -Fxq system-db:gdm "$profile"; then
    # Preserve the distribution profile and put our system DB just after user DB.
    sudo sed -i '/^user-db:/a system-db:gdm' "$profile"
fi
sudo grep -Fx system-db:gdm "$profile"
sudo chroot "$root" dconf update
sudo chroot "$root" env DCONF_PROFILE=gdm XDG_CONFIG_HOME=/tmp/elvora-gdm-settings dbus-run-session -- gsettings get org.gnome.shell enabled-extensions | tee "$out/gdm-theme-gate.txt"
grep -Fx "['elvora-greeter@nexora-tech26']" "$out/gdm-theme-gate.txt"
