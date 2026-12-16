#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
part=24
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
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends linux-image-generic linux-firmware casper systemd-sysv gnome-shell gnome-session gdm3 network-manager pipewire wireplumber python3-gi gir1.2-gtk-4.0 gir1.2-adw-1 adwaita-icon-theme hicolor-icon-theme update-manager sudo dbus-user-session xwayland gnome-terminal
sudo chroot "$root" systemctl enable gdm3 NetworkManager
sudo mkdir -p "$root/usr/share/elvora/apps" "$root/usr/local/bin" "$root/usr/share/applications"
sudo cp image/foundation/apps/part2{2,3,4}.py "$root/usr/share/elvora/apps/"
sudo cp image/ubuntu/elvora-app "$root/usr/local/bin/elvora-app"
sudo chmod 755 "$root/usr/local/bin/elvora-app"
for app in explorer about monitor disks clock calendar calculator notepad emoji screenshot backup store mail browser maps contacts tasks updater; do
  case "$app" in
    explorer) icon=system-file-manager;; clock) icon=org.gnome.clocks;; calendar) icon=x-office-calendar;; calculator) icon=accessories-calculator;; notepad) icon=accessories-text-editor;; disks) icon=drive-harddisk;; monitor) icon=utilities-system-monitor;; browser) icon=web-browser;; mail) icon=internet-mail;; maps) icon=applications-internet;; contacts) icon=x-office-address-book;; tasks) icon=view-list-symbolic;; store) icon=system-software-install;; updater) icon=system-software-update;; screenshot) icon=applets-screenshooter;; backup) icon=drive-removable-media;; *) icon=applications-utilities;;
  esac
  case "$app" in
    about) name='About PC';; monitor) name='System Monitor';; *) name="${app^}";;
  esac
  printf '[Desktop Entry]\nType=Application\nName=%s\nExec=elvora-app %s\nTerminal=false\nIcon=%s\nCategories=Utility;\n' "$name" "$app" "$icon" | sudo tee "$root/usr/share/applications/elvora-$app.desktop" >/dev/null
done
sudo rm -f "$root/etc/os-release"
printf 'NAME="Elvora OS"\nPRETTY_NAME="Elvora OS 0.1.0-dev"\nID=elvora\nID_LIKE="ubuntu debian"\nVERSION_ID="0.1.0-dev"\nUBUNTU_CODENAME=resolute\n' | sudo tee "$root/usr/lib/os-release"
sudo ln -s ../usr/lib/os-release "$root/etc/os-release"
sudo chroot "$root" python3 -m compileall -q /usr/share/elvora/apps
sudo mkdir -p "$root/usr/share/glib-2.0/schemas"
printf '%s\n' '[org.gnome.desktop.wm.preferences]' "button-layout=':minimize,close'" '[org.gnome.desktop.interface]' "color-scheme='prefer-dark'" | sudo tee "$root/usr/share/glib-2.0/schemas/99_elvora.gschema.override"
sudo chroot "$root" glib-compile-schemas /usr/share/glib-2.0/schemas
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
sudo grub-mkrescue -o "$out/ElvoraOS-Part24-AMD64.iso" "$work/iso"
sudo chown -R "$(id -u):$(id -g)" "$out"
(cd "$out"; sha256sum ElvoraOS-Part24-AMD64.iso > ISO-SHA256SUMS)
stat -c '%s' "$out/ElvoraOS-Part24-AMD64.iso" > "$out/iso-size-bytes.txt"
