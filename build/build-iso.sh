#!/usr/bin/env bash
set -Eeuo pipefail
export DEBIAN_FRONTEND=noninteractive
base="$(pwd)"
work="$(mktemp -d)"
root="$work/root"
iso="$work/iso"
cleanup(){
 for p in dev/pts dev proc sys; do
  if mountpoint -q "$root/$p"; then umount "$root/$p" || return 1; fi
 done
 if findmnt -rn -o TARGET | grep -F "$work/" >/dev/null; then
  echo "Refusing cleanup: mounts remain under $work" >&2
  return 1
 fi
 rm -rf --one-file-system -- "$work"
}
trap cleanup EXIT
mkdir -p "$root" "$iso/casper" "$iso/boot/grub" "$base/output"
debootstrap --arch=amd64 --variant=minbase resolute "$root" https://archive.ubuntu.com/ubuntu/
for p in dev proc sys; do mount --bind "/$p" "$root/$p"; done
mount --bind /dev/pts "$root/dev/pts"
printf '#!/bin/sh\nexit 101\n' > "$root/usr/sbin/policy-rc.d"
chmod +x "$root/usr/sbin/policy-rc.d"
printf 'deb https://archive.ubuntu.com/ubuntu/ resolute main restricted universe multiverse\ndeb https://archive.ubuntu.com/ubuntu/ resolute-updates main restricted universe multiverse\ndeb https://security.ubuntu.com/ubuntu/ resolute-security main restricted universe multiverse\n' > "$root/etc/apt/sources.list"
chroot "$root" apt-get update
chroot "$root" apt-get install -y --no-install-recommends linux-generic linux-firmware libgl1-mesa-dri libegl-mesa0 libgbm1 libegl1 libgles2 libxkbcommon-x11-0 libx11-6 libxcb1 mesa-vulkan-drivers libvulkan1 vulkan-tools libwayland-client0 libwayland-server0 wayland-protocols weston libseat1 xwayland xauth x11-utils libinput-tools libxkbcommon0 libdrm2 libdrm-tests mesa-utils edid-decode casper systemd-sysv libpam-systemd libpam-pwquality accountsservice lightdm lightdm-gtk-greeter xfce4-screensaver sudo locales network-manager systemd-resolved systemd-timesyncd dbus python3-dbus python3-gi python3-gi-cairo gir1.2-gtk-4.0 nautilus gnome-console dbus-user-session fonts-dejavu bluez upower power-profiles-daemon brightnessctl pipewire wireplumber pipewire-pulse alsa-utils apparmor apparmor-utils nftables polkitd pkexec mokutil btrfs-progs zram-tools cryptsetup parted dosfstools e2fsprogs pciutils usbutils curl ca-certificates nano
chroot "$root" locale-gen en_US.UTF-8
echo LANG=en_US.UTF-8 > "$root/etc/default/locale"
echo elvora > "$root/etc/hostname"
rm -f "$root/etc/os-release"
printf 'NAME="Elvora OS"\nPRETTY_NAME="Elvora OS 0.0.30-dev"\nID=elvora\nID_LIKE="ubuntu debian"\nVERSION_ID="0.0.30"\nUBUNTU_CODENAME=resolute\n' > "$root/etc/os-release"
echo 'Welcome to Elvora OS - Part 30 foundation preview' > "$root/etc/issue"
chroot "$root" systemctl enable NetworkManager systemd-resolved systemd-timesyncd
install -d "$root/usr/local/bin" "$root/etc/systemd/system" "$root/etc/elvora"
cat > "$root/etc/nftables.conf" <<'NFT'
#!/usr/sbin/nft -f
table inet elvora {
 chain input {
  type filter hook input priority filter; policy drop;
  iifname "lo" accept
  ct state established,related accept
  ip protocol icmp accept
  meta l4proto ipv6-icmp accept
  udp sport 67 udp dport 68 accept
  udp sport 547 udp dport 546 accept
 }
 chain forward { type filter hook forward priority filter; policy drop; }
 chain output { type filter hook output priority filter; policy accept; }
}
NFT
install -d "$root/etc/systemd/logind.conf.d" "$root/etc/security/pwquality.conf.d" "$root/etc/skel/.config/elvora"
cat > "$root/etc/systemd/logind.conf.d/60-elvora.conf" <<'LOGIND'
[Login]
HandlePowerKey=poweroff
HandleLidSwitch=suspend
HandleLidSwitchExternalPower=suspend
HandleLidSwitchDocked=ignore
KillUserProcesses=no
IdleAction=ignore
LOGIND
cat > "$root/etc/security/pwquality.conf.d/60-elvora.conf" <<'PW'
minlen = 10
difok = 3
PW
printf 'LANG=en_US.UTF-8\n' > "$root/etc/skel/.config/elvora/environment"
chmod 0700 "$root/etc/skel/.config/elvora"
cat > "$root/etc/elvora/session.conf" <<'SESSION'
# Reserved configuration for the future Elvora graphical session.
default_locale=en_US.UTF-8
SESSION
install -d "$root/usr/lib/elvora" "$root/etc/dbus-1/system.d" "$root/usr/share/dbus-1/interfaces"
cat > "$root/usr/lib/elvora/system-service.py" <<'PY'
import platform
import dbus
import dbus.service
from dbus.mainloop.glib import DBusGMainLoop
from gi.repository import GLib

class System(dbus.service.Object):
    @dbus.service.method("org.elvora.System1", in_signature="", out_signature="s")
    def GetVersion(self):
        return "0.0.30-dev"

    @dbus.service.method("org.elvora.System1", in_signature="", out_signature="a{ss}")
    def GetSystemInfo(self):
        return {"version": self.GetVersion(), "kernel": platform.release(),
                "architecture": platform.machine()}

DBusGMainLoop(set_as_default=True)
bus = dbus.SystemBus()
name = dbus.service.BusName("org.elvora.System1", bus=bus, do_not_queue=True)
service = System(name, "/org/elvora/System1")
GLib.MainLoop().run()
PY
cat > "$root/etc/dbus-1/system.d/org.elvora.System1.conf" <<'DBUS'
<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-BUS Bus Configuration 1.0//EN" "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">
<busconfig>
 <policy user="elvora-system">
  <allow own="org.elvora.System1"/>
 </policy>
 <policy context="default">
  <allow send_destination="org.elvora.System1" send_interface="org.elvora.System1"/>
  <allow send_destination="org.elvora.System1" send_interface="org.freedesktop.DBus.Introspectable"/>
 </policy>
</busconfig>
DBUS
cat > "$root/usr/share/dbus-1/interfaces/org.elvora.System1.xml" <<'XML'
<node>
 <interface name="org.elvora.System1">
  <method name="GetVersion"><arg type="s" direction="out"/></method>
  <method name="GetSystemInfo"><arg type="a{ss}" direction="out"/></method>
 </interface>
</node>
XML
chroot "$root" useradd --system --no-create-home --shell /usr/sbin/nologin elvora-system
cat > "$root/etc/systemd/system/elvora-system.service" <<'UNIT'
[Unit]
Description=Elvora System IPC Service
After=dbus.service
Requires=dbus.service
[Service]
Type=dbus
BusName=org.elvora.System1
User=elvora-system
ExecStart=/usr/bin/python3 /usr/lib/elvora/system-service.py
Restart=on-failure
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
RestrictAddressFamilies=AF_UNIX
CapabilityBoundingSet=
[Install]
WantedBy=multi-user.target
UNIT
chroot "$root" python3 -m py_compile /usr/lib/elvora/system-service.py
chroot "$root" python3 -c 'import dbus; from gi.repository import GLib'
chroot "$root" systemctl enable elvora-system.service
install -d "$root/etc/systemd/journald.conf.d"
cat > "$root/etc/systemd/journald.conf.d/60-elvora.conf" <<'JOURNAL'
[Journal]
SystemMaxUse=200M
RuntimeMaxUse=64M
Compress=yes
JOURNAL
cat > "$root/etc/default/zramswap" <<'ZRAM'
ALGO=zstd
PERCENT=25
PRIORITY=100
ZRAM
cat > "$root/usr/local/bin/elvora" <<'CLI'
#!/bin/bash
set -u
case "${1:-} ${2:-}" in
 "security status"|"security audit")
  for service in apparmor nftables polkit; do
   printf '%s: ' "$service"
   systemctl is-active "$service" || true
  done
  printf 'Secure Boot: '
  if command -v mokutil >/dev/null; then mokutil --sb-state; else echo 'Not verified'; fi
  ;;
 "security firewall") exec nft list table inet elvora ;;
 "security encryption") exec lsblk -o NAME,TYPE,FSTYPE ;;
 "security integrity") exec dpkg --verify ;;
 "security permissions") exec pkaction ;;
 "security secure-boot") if command -v mokutil >/dev/null; then exec mokutil --sb-state; else echo 'Not verified'; exit 2; fi ;;
 "session list") exec loginctl list-sessions ;;
 "session status") exec loginctl session-status "${3:-self}" ;;
 "session seats") exec loginctl list-seats ;;
 "session lock") exec loginctl lock-session "${3:-self}" ;;
 "user list") getent passwd | awk -F: '$3 >= 1000 && $3 < 60000 {print $1, $3, $6, $7}' ;;
 "user info") exec id "${3:-$(id -un)}" ;;
 "user groups") exec groups "${3:-$(id -un)}" ;;
 "system info") cat /etc/os-release; uname -srmo ;;
 "storage list") exec lsblk -o NAME,TYPE,SIZE,FSTYPE,MOUNTPOINTS ;;
 "graphics devices") exec lspci -nnk ;;
 "graphics displays")
  for connector in /sys/class/drm/card*-*; do
   [ -r "$connector/status" ] || continue
   printf '\n%s: ' "${connector##*/}"
   cat "$connector/status"
   if [ -r "$connector/modes" ]; then cat "$connector/modes"; fi
  done ;;
 "graphics edid")
  for connector in /sys/class/drm/card*-*; do
   [ -s "$connector/edid" ] || continue
   printf '\n%s\n' "${connector##*/}"
   edid-decode "$connector/edid" || true
  done ;;
 "graphics vulkan") exec vulkaninfo --summary ;;
 "graphics input") exec libinput list-devices ;;
 "graphics status")
  ls -l /dev/dri 2>/dev/null || echo 'No DRM devices exposed'
  printf 'Session type: %s\n' "${XDG_SESSION_TYPE:-unknown}"
  ;;
 "ipc version") exec busctl call org.elvora.System1 /org/elvora/System1 org.elvora.System1 GetVersion ;;
 "ipc info") exec busctl call org.elvora.System1 /org/elvora/System1 org.elvora.System1 GetSystemInfo ;;
 "ipc inspect") exec busctl introspect org.elvora.System1 /org/elvora/System1 ;;
 "ipc status") exec systemctl status elvora-system.service --no-pager ;;
 "recovery status") systemctl --failed --no-pager; df -h /; free -h ;;
 "recovery logs") exec journalctl -b -p warning --no-pager -n 200 ;;
 "recovery previous") exec journalctl -b -1 -p warning --no-pager -n 200 ;;
 "recovery snapshots")
  target="${3:-/}"
  if [ "$(findmnt -n -o FSTYPE --target "$target")" != btrfs ]; then echo 'Target is not on Btrfs'; exit 2; fi
  exec btrfs subvolume list -s "$target" ;;
 "recovery snapshot")
  if [ "$#" -ne 4 ]; then echo 'Usage: elvora recovery snapshot SOURCE DESTINATION'; exit 2; fi
  if [ "$(findmnt -n -o FSTYPE --target "$3")" != btrfs ]; then echo 'Source is not on Btrfs'; exit 2; fi
  exec btrfs subvolume snapshot -r -- "$3" "$4" ;;
 "recovery packages") exec dpkg --audit ;;
 "performance memory") free -h; swapon --show ;;
 "performance boot") exec systemd-analyze time ;;
 "performance services") exec systemd-analyze blame ;;
 "performance storage") exec df -hT ;;
 "version ") echo 'Elvora OS 0.0.30-dev' ;;
 *) echo 'Usage: elvora {security|session|user|system|storage|graphics|ipc|recovery|performance|version}; session: list/status/seats/lock; user: list/info/groups'; exit 2 ;;
esac
CLI
chmod 0755 "$root/usr/local/bin/elvora"
bash -n "$root/usr/local/bin/elvora"
chroot "$root" /usr/local/bin/elvora version | grep -Fx "Elvora OS 0.0.30-dev"
chroot "$root" /usr/local/bin/elvora user list
chroot "$root" /usr/local/bin/elvora system info
chroot "$root" dpkg-query -W libegl-mesa0 libgbm1 mesa-vulkan-drivers libwayland-server0 libdrm2 libinput-tools
chroot "$root" /usr/local/bin/elvora graphics status
chroot "$root" systemctl enable apparmor nftables zramswap
printf 'net.ipv4.conf.all.accept_redirects = 0\nnet.ipv6.conf.all.accept_redirects = 0\nnet.ipv4.conf.all.send_redirects = 0\n' > "$root/etc/sysctl.d/90-elvora-security.conf"
install -m 0755 "$base/shell/elvora-shell.py" "$root/usr/local/bin/elvora-shell"
chroot "$root" python3 -m py_compile /usr/local/bin/elvora-shell
# Apply shared Edge styling to GTK4 applications for newly created users.
install -d "$root/etc/skel/.config/gtk-4.0"
cat > "$root/etc/skel/.config/gtk-4.0/gtk.css" <<'EDGE_THEME'
/* Elvora Edge: sharp 45-degree opposing corners. */
button, entry, spinbutton, dropdown > button, menubutton > button, searchentry,
headerbar, .titlebar, frame > border, list, row, scale trough, scale highlight,
switch, switch slider, check, radio, progressbar trough, progressbar progress,
popover > contents, dialog, window, .card {
  border-radius: 0;
}
button, entry, dropdown > button, menubutton > button, searchentry {
  background-color: transparent;
  background-image: linear-gradient(45deg, transparent 4px, #293d59 4px), linear-gradient(225deg, transparent 4px, #293d59 4px);
  background-size: 50% 100%, 50% 100%;
  background-position: left center, right center;
  background-repeat: no-repeat;
  border-color: transparent;
  box-shadow: none;
  color: #f2f5ff;
}
button:hover, button:checked, button.suggested-action {
  background-image: linear-gradient(45deg, transparent 4px, #456da7 4px), linear-gradient(225deg, transparent 4px, #456da7 4px);
}
button:active {
  background-image: linear-gradient(45deg, transparent 4px, #34547e 4px), linear-gradient(225deg, transparent 4px, #34547e 4px);
}
button:disabled { opacity: 0.5; }
button:focus-visible, entry:focus-within { outline: 2px solid #8ebaff; outline-offset: -3px; }
headerbar, .titlebar { background-color: #22324b; color: #f2f5ff; }
EDGE_THEME

install -m 0755 "$base/target/release/elvora-compositor" "$root/usr/local/bin/elvora-compositor"
install -d "$root/etc/lightdm/lightdm-gtk-greeter.conf.d"
cat > "$root/etc/lightdm/lightdm-gtk-greeter.conf.d/60-elvora.conf" <<'GREETER'
[greeter]
background=#17243b
theme-name=Adwaita-dark
font-name=Sans 12
clock-format=%a, %d %b  %H:%M
indicators=~host;~spacer;~clock;~session;~power
GREETER
install -d "$root/usr/share/wayland-sessions" "$root/etc/systemd/system/getty@tty1.service.d"
cat > "$root/usr/local/bin/elvora-live-session" <<'SESSION'
#!/bin/bash
set -euo pipefail
export XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=Elvora GDK_BACKEND=wayland
export WAYLAND_DISPLAY=elvora-live
: "${XDG_RUNTIME_DIR:?PAM runtime directory required}"
unset DISPLAY
export LIBSEAT_BACKEND=logind
log="$XDG_RUNTIME_DIR/elvora-weston.log"
pid=""
cleanup() {
    if [ -n "$pid" ]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
}
trap cleanup EXIT
for mode in default software; do
    args=(--backend=drm-backend.so --socket="$WAYLAND_DISPLAY" --shell=kiosk-shell.so)
    if [ "$mode" = software ]; then
        if weston --help 2>&1 | grep -q -- '--renderer'; then args+=(--renderer=pixman); else args+=(--use-pixman); fi
    fi
    weston "${args[@]}" --log="$log.$mode" &
    pid=$!
    for i in $(seq 1 150); do
        kill -0 "$pid" 2>/dev/null || break
        if [ -S "$XDG_RUNTIME_DIR/$WAYLAND_DISPLAY" ]; then
            dbus-run-session -- /usr/local/bin/elvora-shell
            exit $?
        fi
        sleep 0.1
    done
    cleanup
    pid=""
    cat "$log.$mode" >&2 || true
done
echo "Weston DRM startup failed; logs: $log.*" >&2
exit 1
SESSION
chmod 0755 "$root/usr/local/bin/elvora-live-session"
bash -n "$root/usr/local/bin/elvora-live-session"
cat > "$root/etc/systemd/system/getty@tty1.service.d/60-elvora-live.conf" <<'GETTY'
[Service]
ExecStart=
ExecStart=-/sbin/agetty --autologin elvora --noclear %I $TERM
GETTY
cat > "$root/etc/skel/.bash_profile" <<'PROFILE'
if [ "$(tty)" = /dev/tty1 ] && grep -qw boot=casper /proc/cmdline && ! grep -qw nomodeset /proc/cmdline; then
    /usr/local/bin/elvora-live-session || echo "Elvora graphical session failed; use the console for diagnostics."
fi
PROFILE
chroot "$root" systemctl set-default multi-user.target
chroot "$root" systemctl disable lightdm.service || true
cat > "$root/usr/share/wayland-sessions/elvora-preview.desktop" <<'DESKTOP'
[Desktop Entry]
Name=Elvora Preview (Weston backend)
Exec=/usr/local/bin/elvora-live-session
Type=Application
DESKTOP
chroot "$root" /usr/local/bin/elvora-compositor --version
chroot "$root" /usr/local/bin/elvora-compositor --self-test
chroot "$root" /usr/local/bin/elvora-compositor --window-test
chroot "$root" /usr/local/bin/elvora-compositor --input-test
chroot "$root" /usr/local/bin/elvora-compositor --display-test
chroot "$root" /usr/local/bin/elvora-compositor --gpu-test
chroot "$root" /usr/local/bin/elvora-compositor --gesture-test
chroot "$root" /usr/local/bin/elvora-compositor --xwayland-probe
chroot "$root" apt-get clean
rm -f "$root/usr/sbin/policy-rc.d"
cat > "$root/etc/systemd/system/elvora-boot-check.service" <<'UNIT'
[Unit]
Description=Elvora boot verification
After=elvora-system.service
Requires=elvora-system.service
[Service]
Type=oneshot
ExecStart=/usr/local/bin/elvora-boot-check
[Install]
WantedBy=multi-user.target
UNIT
cat > "$root/usr/local/bin/elvora-boot-check" <<'CHECK'
#!/bin/bash
set -euo pipefail
test "$(elvora version)" = "Elvora OS 0.0.30-dev"
elvora ipc version | grep -F '0.0.30-dev'
systemctl is-active --quiet elvora-system.service
echo ELVORA_BOOT_OK > /dev/console
CHECK
chmod 0755 "$root/usr/local/bin/elvora-boot-check"
bash -n "$root/usr/local/bin/elvora-boot-check"
chroot "$root" systemctl enable elvora-boot-check.service
chroot "$root" dpkg --audit > "$base/output/package-audit.txt"
test ! -s "$base/output/package-audit.txt"
truncate -s 0 "$root/etc/machine-id"
rm -f "$root/var/lib/dbus/machine-id"
ln -s /etc/machine-id "$root/var/lib/dbus/machine-id"
kernel="$(find "$root/boot" -name 'vmlinuz-*' | sort -V | tail -1)"
version="${kernel##*/vmlinuz-}"
chroot "$root" update-initramfs -u -k "$version"
cp "$kernel" "$iso/casper/vmlinuz"
cp "$root/boot/initrd.img-$version" "$iso/casper/initrd"
chroot "$root" dpkg-query -W > "$base/output/package-manifest-amd64.txt"
for p in dev/pts dev proc sys; do umount "$root/$p"; done
mksquashfs "$root" "$iso/casper/filesystem.squashfs" -comp zstd -noappend
du -sx --block-size=1 "$root" | cut -f1 > "$iso/casper/filesystem.size"
cat > "$iso/boot/grub/grub.cfg" <<'EOF'
serial --unit=0 --speed=115200
terminal_output console serial
set timeout=5
menuentry "Elvora OS - Live" {
 linux /casper/vmlinuz boot=casper username=elvora hostname=elvora noprompt console=tty0 console=ttyS0,115200n8 ---
 initrd /casper/initrd
}
menuentry "Elvora OS - Recovery (emergency shell)" {
 linux /casper/vmlinuz boot=casper username=elvora hostname=elvora nomodeset systemd.unit=rescue.target ---
 initrd /casper/initrd
}
menuentry "Elvora OS - Diagnostics" {
 linux /casper/vmlinuz boot=casper username=elvora hostname=elvora console=tty0 console=ttyS0,115200n8 nomodeset ---
 initrd /casper/initrd
}
EOF
grub-mkrescue -o "$base/output/elvora-os-0.0.30-dev-part30-amd64.iso" "$iso"
cd "$base/output"
sha256sum *.iso > SHA256SUMS
