#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
part=32
python3 build/manage-patches.py
out="$PWD/foundation-output"
mkdir -p "$out"
work="$(mktemp -d)"
trap 'sudo umount -R "$work/root/dev" 2>/dev/null || true; sudo umount "$work/root/proc" 2>/dev/null || true; sudo umount "$work/root/sys" 2>/dev/null || true; sudo rm -rf "$work"' EXIT
root="$work/root"
sudo debootstrap --arch=amd64 resolute "$root" http://archive.ubuntu.com/ubuntu/
sudo cp /etc/resolv.conf "$root/etc/resolv.conf"
sudo mount --rbind /dev "$root/dev"
sudo mount --make-rslave "$root/dev"
sudo mount -t proc proc "$root/proc"
sudo mount -t sysfs sys "$root/sys"
printf '%s\n' 'deb http://archive.ubuntu.com/ubuntu resolute main universe restricted multiverse' 'deb http://archive.ubuntu.com/ubuntu resolute-updates main universe restricted multiverse' 'deb http://security.ubuntu.com/ubuntu resolute-security main universe restricted multiverse' | sudo tee "$root/etc/apt/sources.list"
sudo chroot "$root" apt-get update
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends linux-image-generic linux-firmware casper systemd-sysv gnome-shell gnome-session gdm3 network-manager pipewire wireplumber python3-gi gir1.2-gtk-4.0 gir1.2-adw-1 gir1.2-webkit-6.0 adwaita-icon-theme hicolor-icon-theme update-manager sudo dbus-user-session xwayland x11-utils gnome-terminal nautilus gnome-control-center gnome-calculator gnome-calendar gnome-clocks gnome-text-editor gnome-weather gnome-system-monitor gnome-disk-utility gnome-software loupe evince file-roller gnome-characters gnome-contacts gnome-maps rhythmbox totem flatpak gnome-software-plugin-flatpak kdeconnect
sudo chroot "$root" systemctl enable gdm3 NetworkManager
sudo rm -f "$root/etc/os-release"
printf 'NAME="Elvora OS"\nPRETTY_NAME="Elvora OS 0.1.0-dev"\nID=elvora\nID_LIKE="ubuntu debian"\nVERSION_ID="0.1.0-dev"\nUBUNTU_CODENAME=resolute\n' | sudo tee "$root/usr/lib/os-release"
sudo ln -s ../usr/lib/os-release "$root/etc/os-release"
sudo mkdir -p "$root/usr/share/glib-2.0/schemas"
printf '%s\n' '[org.gnome.desktop.wm.preferences]' "button-layout=':minimize,close'" '[org.gnome.desktop.interface]' "color-scheme='prefer-dark'" | sudo tee "$root/usr/share/glib-2.0/schemas/99_elvora.gschema.override"
sudo chroot "$root" glib-compile-schemas /usr/share/glib-2.0/schemas
sudo install -Dm755 image/ubuntu/vm "$root/usr/local/bin/elvora-vm"
printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=VM' 'Exec=elvora-vm' 'Icon=computer' 'Categories=System;' 'Terminal=false' | sudo tee "$root/usr/share/applications/elvora-vm.desktop"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-vm
sudo chroot "$root" test -x /usr/bin/Xwayland
sudo chroot "$root" dpkg-query -W xwayland mutter gnome-shell
sudo install -Dm755 image/ubuntu/internet "$root/usr/local/bin/elvora-internet"
printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=Internet' 'Exec=elvora-internet' 'Icon=web-browser' 'Categories=Network;WebBrowser;' 'Terminal=false' | sudo tee "$root/usr/share/applications/elvora-internet.desktop"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-internet
sudo chroot "$root" python3 -c 'import gi; gi.require_version("WebKit","6.0"); from gi.repository import WebKit'
sudo test -d "$root/usr/share/wayland-sessions"
sudo find "$root/usr/share/wayland-sessions" -name '*.desktop' -print | grep -q .
sudo install -Dm755 image/ubuntu/connect "$root/usr/local/bin/elvora-connect"
printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=Connect' 'Exec=elvora-connect' 'Icon=network-wireless' 'Categories=Network;' 'Terminal=false' | sudo tee "$root/usr/share/applications/elvora-connect.desktop"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-connect
sudo chroot "$root" test -x /usr/bin/kdeconnect-cli
sudo chroot "$root" systemctl is-enabled gdm3
sudo chroot "$root" dpkg-query -W gdm3 gnome-session
sudo install -Dm755 image/ubuntu/ai "$root/usr/local/bin/elvora-ai"
printf '%s\n' '[Desktop Entry]' 'Type=Application' 'Name=AI' 'Exec=elvora-ai' 'Icon=system-search' 'Categories=Utility;' 'Terminal=false' | sudo tee "$root/usr/share/applications/elvora-ai.desktop"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-ai
sudo chroot "$root" apt-get clean
sudo rm -rf "$root/var/lib/apt/lists/"*
sudo umount -R "$root/dev"
sudo umount "$root/proc" "$root/sys"
mkdir -p "$work/iso/casper" "$work/iso/boot/grub"
kernel="$(find "$root/boot" -name 'vmlinuz-*' | sort -V | tail -1)"
test -n "$kernel"
sudo cp "$kernel" "$work/iso/casper/vmlinuz"
sudo cp "$root/boot/initrd.img-${kernel##*vmlinuz-}" "$work/iso/casper/initrd"
sudo mksquashfs "$root" "$work/iso/casper/filesystem.squashfs" -comp xz -noappend
printf 'set timeout=5\nmenuentry "Try Elvora OS" {\n linux /casper/vmlinuz boot=casper console=tty0 console=ttyS0 ---\n initrd /casper/initrd\n}\n' > "$work/iso/boot/grub/grub.cfg"
sudo grub-mkrescue -o "$out/ElvoraOS-Part32-AMD64.iso" "$work/iso"
sudo chown -R "$(id -u):$(id -g)" "$out"
(cd "$out"; sha256sum ElvoraOS-Part32-AMD64.iso > ISO-SHA256SUMS)
stat -c '%s' "$out/ElvoraOS-Part32-AMD64.iso" > "$out/iso-size-bytes.txt"
