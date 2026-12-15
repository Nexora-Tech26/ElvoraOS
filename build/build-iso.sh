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
installed=0
for attempt in 1 2 3; do
    if chroot "$root" apt-get update && chroot "$root" apt-get -o Acquire::Retries=3 install -y --no-install-recommends linux-generic linux-firmware libgl1-mesa-dri libegl-mesa0 libgbm1 libegl1 libgles2 libxkbcommon-x11-0 libx11-6 libxcb1 mesa-vulkan-drivers libvulkan1 vulkan-tools libwayland-client0 libwayland-server0 wayland-protocols xwayland xauth x11-utils libinput-tools libxkbcommon0 libdrm2 libdrm-tests mesa-utils edid-decode casper systemd-sysv libpam-systemd libpam-pwquality accountsservice gdm3 gnome-core gnome-shell gnome-session gnome-control-center dconf-cli adwaita-icon-theme gnome-software gnome-weather gnome-clocks gnome-music gnome-calendar gnome-calculator gnome-contacts gnome-maps gnome-text-editor gnome-disk-utility gnome-system-monitor simple-scan file-roller seahorse sudo locales network-manager systemd-resolved systemd-timesyncd dbus python3-dbus python3-gi python3-gi-cairo gir1.2-gtk-4.0 gir1.2-gtk-3.0 nautilus gnome-console dbus-user-session fonts-dejavu bluez upower power-profiles-daemon brightnessctl pipewire wireplumber pipewire-pulse alsa-utils apparmor apparmor-utils nftables polkitd pkexec mokutil btrfs-progs zram-tools cryptsetup parted dosfstools e2fsprogs pciutils usbutils curl ca-certificates nano; then
        installed=1
        break
    fi
    sleep "$((attempt * 10))"
done
test "$installed" = 1
chroot "$root" locale-gen en_US.UTF-8
echo LANG=en_US.UTF-8 > "$root/etc/default/locale"
echo elvora > "$root/etc/hostname"
rm -f "$root/etc/os-release"
printf 'NAME="Elvora OS"\nPRETTY_NAME="Elvora OS 0.0.37-dev"\nID=elvora\nID_LIKE="ubuntu debian"\nVERSION_ID="0.0.37"\nUBUNTU_CODENAME=resolute\n' > "$root/etc/os-release"
echo 'Welcome to Elvora OS - Part 37 Window Management' > "$root/etc/issue"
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
        return "0.0.37-dev"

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
 "version ") echo 'Elvora OS 0.0.37-dev' ;;
 *) echo 'Usage: elvora {security|session|user|system|storage|graphics|ipc|recovery|performance|version}; session: list/status/seats/lock; user: list/info/groups'; exit 2 ;;
esac
CLI
chmod 0755 "$root/usr/local/bin/elvora"
bash -n "$root/usr/local/bin/elvora"
chroot "$root" /usr/local/bin/elvora version | grep -Fx "Elvora OS 0.0.37-dev"
chroot "$root" /usr/local/bin/elvora user list
chroot "$root" /usr/local/bin/elvora system info
chroot "$root" dpkg-query -W libegl-mesa0 libgbm1 mesa-vulkan-drivers libwayland-server0 libdrm2 libinput-tools
chroot "$root" /usr/local/bin/elvora graphics status
chroot "$root" systemctl enable apparmor nftables zramswap
printf 'net.ipv4.conf.all.accept_redirects = 0\nnet.ipv6.conf.all.accept_redirects = 0\nnet.ipv4.conf.all.send_redirects = 0\n' > "$root/etc/sysctl.d/90-elvora-security.conf"
install -m 0755 "$base/shell/elvora-shell.py" "$root/usr/local/bin/elvora-shell"
chroot "$root" python3 -m py_compile /usr/local/bin/elvora-shell
# Shared GTK overrides, retaining upstream theme colors for light/dark.
install -d "$root/etc/skel/.config/gtk-4.0" "$root/etc/skel/.config/gtk-3.0" "$root/usr/share/elvora"
cat > "$root/usr/share/elvora/edge-gtk.css" <<'EDGE_THEME'
/* Soft Edge: retain native GTK colors and states. */
window, dialog, decoration { border-radius: 7px 16px 7px 16px; }
headerbar, .titlebar { border-radius: 7px 16px 0 0; }
button, entry, searchentry, spinbutton, dropdown > button { border-radius: 4px 9px 4px 9px; }
.card, popover > contents, popover > background, .boxed-list { border-radius: 14px; }
row, .sidebar row, menuitem, modelbutton { border-radius: 8px; }
switch, switch slider, scale trough, scale highlight, progressbar trough, progressbar progress { border-radius: 8px; }
button:focus-visible, entry:focus-within { outline: 2px solid #5685f5; outline-offset: -2px; }
EDGE_THEME
cp "$root/usr/share/elvora/edge-gtk.css" "$root/etc/skel/.config/gtk-4.0/gtk.css"
cp "$root/usr/share/elvora/edge-gtk.css" "$root/etc/skel/.config/gtk-3.0/gtk.css"
# GTK3 does not support GTK4 focus-visible/focus-within selectors.
sed -i 's/:focus-visible/:focus/g;s/:focus-within/:focus/g' "$root/etc/skel/.config/gtk-3.0/gtk.css"
install -m 0755 "$base/target/release/elvora-compositor" "$root/usr/local/bin/elvora-compositor"
# GNOME is the production desktop; the experimental compositor is retained only for development.
install -d "$root/etc/gdm3" "$root/etc/dconf/profile" "$root/etc/dconf/db/local.d" "$root/usr/share/backgrounds/elvora"
cat > "$root/etc/gdm3/custom.conf" <<'GDM'
[daemon]
AutomaticLoginEnable=true
AutomaticLogin=elvora
[security]
[xdmcp]
[chooser]
[debug]
GDM
cat > "$root/etc/dconf/profile/user" <<'PROFILE'
user-db:user
system-db:local
PROFILE
cat > "$root/etc/dconf/db/local.d/00-elvora" <<'DCONF'
[org/gnome/desktop/interface]
color-scheme='prefer-dark'
enable-animations=true
gtk-theme='Adwaita'
icon-theme='Elvora-Edge'
[org/gnome/shell]
enabled-extensions=['elvora-edge@elvora.os','elvora-dock@elvora.os','elvora-gestures@elvora.os','elvora-windows@elvora.os']
favorite-apps=['org.gnome.Nautilus.desktop','org.gnome.Software.desktop','org.gnome.Settings.desktop','org.gnome.Console.desktop']
[org/gnome/desktop/background]
picture-uri='file:///usr/share/backgrounds/elvora/edge-light.svg'
picture-uri-dark='file:///usr/share/backgrounds/elvora/edge-night.svg'
DCONF
cat > "$root/usr/share/backgrounds/elvora/edge.svg" <<'SVG'
<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#101d36"/><stop offset="1" stop-color="#8399bd"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#g)"/><path d="M0 800L950 0H1450L250 1080H0Z" fill="#ffffff" opacity=".09"/><path d="M700 1080L1920 80V480L1250 1080Z" fill="#0c1932" opacity=".25"/></svg>
SVG
cat > "$root/usr/share/backgrounds/elvora/edge-light.svg" <<'WALL'
<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1920 1080"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#e6eefb"/><stop offset="1" stop-color="#8ba9d5"/></linearGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#ffffff" stop-opacity=".36"/><stop offset="1" stop-color="#ffffff" stop-opacity=".04"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#bg)"/><path d="M-180 870L920 -80H1390Q1430 -80 1400 -40L260 1100H-180Z" fill="url(#glass)"/><path d="M590 1120L1780 -30H2020V430L1250 1120Z" fill="url(#glass)" stroke="#ffffff" stroke-opacity=".22" stroke-width="2"/><path d="M870 1080L1920 100" stroke="#ffffff" stroke-opacity=".18" stroke-width="3"/></svg>
WALL
cat > "$root/usr/share/backgrounds/elvora/edge-dawn.svg" <<'WALL'
<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1920 1080"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#34456d"/><stop offset="1" stop-color="#d49a91"/></linearGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#ffe2c8" stop-opacity=".36"/><stop offset="1" stop-color="#ffe2c8" stop-opacity=".04"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#bg)"/><path d="M-180 870L920 -80H1390Q1430 -80 1400 -40L260 1100H-180Z" fill="url(#glass)"/><path d="M590 1120L1780 -30H2020V430L1250 1120Z" fill="url(#glass)" stroke="#ffe2c8" stroke-opacity=".22" stroke-width="2"/><path d="M870 1080L1920 100" stroke="#ffe2c8" stroke-opacity=".18" stroke-width="3"/></svg>
WALL
cat > "$root/usr/share/backgrounds/elvora/edge-day.svg" <<'WALL'
<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1920 1080"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#193d73"/><stop offset="1" stop-color="#74b6e4"/></linearGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#c7e9ff" stop-opacity=".36"/><stop offset="1" stop-color="#c7e9ff" stop-opacity=".04"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#bg)"/><path d="M-180 870L920 -80H1390Q1430 -80 1400 -40L260 1100H-180Z" fill="url(#glass)"/><path d="M590 1120L1780 -30H2020V430L1250 1120Z" fill="url(#glass)" stroke="#c7e9ff" stroke-opacity=".22" stroke-width="2"/><path d="M870 1080L1920 100" stroke="#c7e9ff" stroke-opacity=".18" stroke-width="3"/></svg>
WALL
cat > "$root/usr/share/backgrounds/elvora/edge-dusk.svg" <<'WALL'
<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1920 1080"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#201c48"/><stop offset="1" stop-color="#805eaa"/></linearGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#e3b2db" stop-opacity=".36"/><stop offset="1" stop-color="#e3b2db" stop-opacity=".04"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#bg)"/><path d="M-180 870L920 -80H1390Q1430 -80 1400 -40L260 1100H-180Z" fill="url(#glass)"/><path d="M590 1120L1780 -30H2020V430L1250 1120Z" fill="url(#glass)" stroke="#e3b2db" stroke-opacity=".22" stroke-width="2"/><path d="M870 1080L1920 100" stroke="#e3b2db" stroke-opacity=".18" stroke-width="3"/></svg>
WALL
cat > "$root/usr/share/backgrounds/elvora/edge-night.svg" <<'WALL'
<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160" viewBox="0 0 1920 1080"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#080f20"/><stop offset="1" stop-color="#233d68"/></linearGradient><linearGradient id="glass" x2="1" y2="1"><stop stop-color="#719bdf" stop-opacity=".36"/><stop offset="1" stop-color="#719bdf" stop-opacity=".04"/></linearGradient></defs><rect width="1920" height="1080" fill="url(#bg)"/><path d="M-180 870L920 -80H1390Q1430 -80 1400 -40L260 1100H-180Z" fill="url(#glass)"/><path d="M590 1120L1780 -30H2020V430L1250 1120Z" fill="url(#glass)" stroke="#719bdf" stroke-opacity=".22" stroke-width="2"/><path d="M870 1080L1920 100" stroke="#719bdf" stroke-opacity=".18" stroke-width="3"/></svg>
WALL
cat > "$root/usr/share/backgrounds/elvora/dynamic.xml" <<'WALL'
<background><starttime><year>2026</year><month>1</month><day>1</day><hour>0</hour><minute>0</minute><second>0</second></starttime><static><duration>21300</duration><file>/usr/share/backgrounds/elvora/edge-night.svg</file></static><transition type="overlay"><duration>300</duration><from>/usr/share/backgrounds/elvora/edge-night.svg</from><to>/usr/share/backgrounds/elvora/edge-dawn.svg</to></transition><static><duration>6900</duration><file>/usr/share/backgrounds/elvora/edge-dawn.svg</file></static><transition type="overlay"><duration>300</duration><from>/usr/share/backgrounds/elvora/edge-dawn.svg</from><to>/usr/share/backgrounds/elvora/edge-day.svg</to></transition><static><duration>35700</duration><file>/usr/share/backgrounds/elvora/edge-day.svg</file></static><transition type="overlay"><duration>300</duration><from>/usr/share/backgrounds/elvora/edge-day.svg</from><to>/usr/share/backgrounds/elvora/edge-dusk.svg</to></transition><static><duration>6900</duration><file>/usr/share/backgrounds/elvora/edge-dusk.svg</file></static><transition type="overlay"><duration>300</duration><from>/usr/share/backgrounds/elvora/edge-dusk.svg</from><to>/usr/share/backgrounds/elvora/edge-night.svg</to></transition><static><duration>14100</duration><file>/usr/share/backgrounds/elvora/edge-night.svg</file></static><transition type="overlay"><duration>300</duration><from>/usr/share/backgrounds/elvora/edge-night.svg</from><to>/usr/share/backgrounds/elvora/edge-night.svg</to></transition></background>
WALL
install -d "$root/usr/share/gnome-background-properties"
cat > "$root/usr/share/gnome-background-properties/elvora.xml" <<'WALL'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE wallpapers SYSTEM "gnome-wp-list.dtd">
<wallpapers><wallpaper deleted="false"><name>Elvora Dynamic — 24 Hours</name><filename>/usr/share/backgrounds/elvora/dynamic.xml</filename><options>zoom</options></wallpaper><wallpaper deleted="false"><name>Elvora Light / Dark</name><filename>/usr/share/backgrounds/elvora/edge-light.svg</filename><filename-dark>/usr/share/backgrounds/elvora/edge-night.svg</filename-dark><options>zoom</options></wallpaper></wallpapers>
WALL
chroot "$root" python3 -c 'import pathlib,xml.etree.ElementTree as E; p=pathlib.Path("/usr/share/backgrounds/elvora"); [E.parse(x) for x in p.glob("*.svg")]; t=E.parse(p/"dynamic.xml"); assert sum(float(x.text) for x in t.findall(".//duration"))==86400; assert all(pathlib.Path(x.text).is_file() for tag in ("file","from","to") for x in t.findall(".//"+tag)); E.parse("/usr/share/gnome-background-properties/elvora.xml"); print("ELVORA_WALLPAPERS_OK")'
install -d "$root/usr/share/icons/Elvora-Edge/scalable/apps"
cat > "$root/usr/share/icons/Elvora-Edge/index.theme" <<'ICONS'
[Icon Theme]
Name=Elvora Edge
Inherits=Adwaita,hicolor
Directories=scalable/apps
[scalable/apps]
Size=64
Type=Scalable
MinSize=16
MaxSize=512
Context=Applications
ICONS
for spec in 'org.gnome.Nautilus:#438bd1:M15 22H28L34 28H49V47H15Z' 'org.gnome.Console:#344760:M16 21L27 32L16 43M31 43H48' 'org.gnome.Settings:#697e9d:M16 24H48M16 40H48M24 19V29M40 35V45' 'org.gnome.Software:#5269df:M17 25H47V48H17ZM25 25V20Q32 10 39 20V25'; do
    IFS=: read -r name color glyph <<< "$spec"
    printf '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M8 2H43Q46 2 49 5L59 15Q62 18 62 22V56Q62 62 56 62H21Q18 62 15 59L5 49Q2 46 2 42V8Q2 2 8 2Z" fill="%s"/><path d="%s" fill="none" stroke="white" stroke-width="3" stroke-linejoin="miter"/></svg>\n' "$color" "$glyph" > "$root/usr/share/icons/Elvora-Edge/scalable/apps/$name.svg"
done
# GNOME Shell extension uses the native stylesheet loader.
ext="$root/usr/share/gnome-shell/extensions/elvora-edge@elvora.os"
install -d "$ext"
major="$(chroot "$root" dpkg-query -W -f='${Version}' gnome-shell | sed -E 's/^[0-9]+://;s/[^0-9].*//')"
printf '{"uuid":"elvora-edge@elvora.os","name":"Elvora Edge","description":"System-wide Edge shell styling","shell-version":["%s"],"version":1}\n' "$major" > "$ext/metadata.json"
cat > "$ext/extension.js" <<'JS'
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import Shell from 'gi://Shell';
export default class ElvoraEdge extends Extension {
    enable() {
        Main.panel.add_style_class_name('elvora-soft-panel');
        this._blur = null;
        try {
            this._blur = new Shell.BlurEffect({mode: Shell.BlurMode.BACKGROUND, radius: 24, brightness: 0.85});
            Main.panel.add_effect_with_name('elvora-glass', this._blur);
        } catch (error) { console.warn('Elvora Glass panel fallback: ' + error); }
    }
    disable() {
        Main.panel.remove_effect_by_name('elvora-glass');
        Main.panel.remove_style_class_name('elvora-soft-panel');
        this._blur = null;
    }
}
JS
cat > "$ext/stylesheet.css" <<'CSS'
#panel.elvora-soft-panel { background-color: rgba(18,30,49,0.76); border-radius: 4px 10px 4px 10px; border: 1px solid rgba(140,170,215,0.35); }
#panel .panel-button { border-radius: 8px; }
.popup-menu-content, .quick-settings, .notification-banner, .dash-background, .modal-dialog { border-radius: 7px 16px 7px 16px; background-color: rgba(18,30,49,0.88); border: 1px solid rgba(140,170,215,0.35); }
.popup-menu-item, .quick-toggle, .quick-menu-toggle, .message, .app-well-app .overview-icon, .search-entry, .workspace-thumbnail, .button, .calendar-day { border-radius: 9px; }
#panel .panel-button:hover, .popup-menu-item:hover { background-color: rgba(86,133,245,0.25); }
CSS
# Add Edge icons for the rest of the bundled GNOME applications.
for spec in 'org.gnome.Calendar:#567bb8:M15 20H49V49H15ZM15 29H49M23 15V24M41 15V24' 'org.gnome.Calculator:#557f85:M18 14H46V50H18ZM23 21H41M23 32H27M37 32H41M23 41H27M37 41H41' 'org.gnome.Weather:#c58c42:M32 15V21M32 43V49M15 32H21M43 32H49M24 24L20 20M40 40L44 44M32 23A9 9 0 1 0 32 41A9 9 0 1 0 32 23' 'org.gnome.clocks:#546db3:M32 15A17 17 0 1 0 32 49A17 17 0 1 0 32 15M32 21V32L41 37' 'org.gnome.Music:#b64e79:M26 43V20L46 15V38M26 27L46 22M26 43A6 5 0 1 1 14 43A6 5 0 1 1 26 43M46 38A6 5 0 1 1 34 38A6 5 0 1 1 46 38' 'org.gnome.TextEditor:#557eaa:M19 14H45V50H19ZM25 23H39M25 31H39M25 39H35' 'org.gnome.Contacts:#638e79:M32 16A8 8 0 1 0 32 32A8 8 0 1 0 32 16M16 49V43Q32 29 48 43V49Z' 'org.gnome.Maps:#578b72:M14 21L26 15L38 21L50 15V43L38 49L26 43L14 49ZM26 15V43M38 21V49' 'org.gnome.DiskUtility:#68798e:M16 19H48V45H16ZM22 38H42M38 26H42' 'org.gnome.SystemMonitor:#426f91:M13 34H22L28 19L36 45L42 30H51' 'org.gnome.SimpleScan:#638a91:M15 29H49V46H15ZM21 18H43V29M21 39H43' 'org.gnome.FileRoller:#b08a55:M17 15H47V49H17ZM32 15V39M28 22H36M28 30H36' 'org.gnome.seahorse:#a88b52:M23 16A9 9 0 1 0 23 34A9 9 0 1 0 23 16M30 32L48 50M39 41L45 35'; do
    IFS=: read -r name color glyph <<< "$spec"
    printf '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><path d="M8 2H43Q46 2 49 5L59 15Q62 18 62 22V56Q62 62 56 62H21Q18 62 15 59L5 49Q2 46 2 42V8Q2 2 8 2Z" fill="%s"/><path d="%s" fill="none" stroke="white" stroke-width="3"/></svg>\n' "$color" "$glyph" > "$root/usr/share/icons/Elvora-Edge/scalable/apps/$name.svg"
done
# Ubuntu 26.04 does not provide Dash to Dock; never attempt to install it.
# Retain the native GNOME overview dash and the Elvora Edge shell extension.
# Built-in dock, independent of unavailable third-party packages.
dock="$root/usr/share/gnome-shell/extensions/elvora-dock@elvora.os"
install -d "$dock"
printf '{"uuid":"elvora-dock@elvora.os","name":"Elvora Dock","description":"Floating favorites and running applications","shell-version":["%s"],"version":1}\n' "$major" > "$dock/metadata.json"
cat > "$dock/extension.js" <<'DOCKJS'
import St from 'gi://St';
import Shell from 'gi://Shell';
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
export default class ElvoraDock extends Extension {
    enable() {
        this._signals = [];
        this._settings = new Gio.Settings({schema_id:'org.gnome.shell'});
        this._interface = new Gio.Settings({schema_id:'org.gnome.desktop.interface'});
        this._apps = Shell.AppSystem.get_default();
        this._dock = new St.BoxLayout({style_class:'elvora-floating-dock', reactive:true});
        Main.layoutManager.addChrome(this._dock, {affectsStruts:false, trackFullscreen:true});
        try {
            this._dock.add_effect_with_name('elvora-glass', new Shell.BlurEffect({mode: Shell.BlurMode.BACKGROUND, radius: 30, brightness: 0.85}));
        } catch (error) { console.warn('Elvora Glass dock fallback: ' + error); }
        this._connect(this._settings,'changed::favorite-apps',()=>this._rebuild());
        this._connect(this._apps,'app-state-changed',()=>this._rebuild());
        this._connect(Main.layoutManager,'monitors-changed',()=>this._position());
        this._connect(this._dock,'notify::width',()=>this._position());
        this._connect(this._dock,'notify::height',()=>this._position());
        this._connect(Main.overview,'showing',()=>this._animateDock(false));
        this._connect(Main.overview,'hidden',()=>this._animateDock(true));
        this._connect(this._interface,'changed::enable-animations',()=>this._animateDock(!Main.overview.visible));
        this._rebuild();
    }
    _connect(obj, signal, cb) { this._signals.push([obj,obj.connect(signal,cb)]); }
    _animateDock(visible) {
        const dock = this._dock;
        if (!dock) return;
        dock.remove_all_transitions();
        const duration = this._interface.get_boolean('enable-animations') ? (visible ? 220 : 160) : 0;
        if (visible) dock.show();
        dock.ease({opacity:visible ? 255 : 0, translation_y:visible ? 0 : 14,
            duration, mode:Clutter.AnimationMode.EASE_OUT_CUBIC,
            onComplete:()=>{ if (!visible && this._dock === dock) dock.hide(); }});
    }
    _animateButton(button, scale) {
        button.remove_all_transitions();
        button.set_pivot_point(0.5,0.5);
        button.ease({scale_x:scale,scale_y:scale,duration:this._interface.get_boolean('enable-animations') ? 140 : 0,mode:Clutter.AnimationMode.EASE_OUT_QUAD});
    }
    _position() {
        const m = Main.layoutManager.primaryMonitor;
        if (!m || !this._dock) return;
        this._dock.set_position(Math.round(m.x+(m.width-this._dock.width)/2),Math.round(m.y+m.height-this._dock.height-12));
    }
    _rebuild() {
        this._dock.destroy_all_children();
        const ids = new Set(this._settings.get_strv('favorite-apps'));
        for (const app of this._apps.get_running()) ids.add(app.get_id());
        for (const id of [...ids].slice(0,12)) {
            const app = this._apps.lookup_app(id);
            if (!app) continue;
            const button = new St.Button({style_class:'elvora-dock-button', reactive:true, can_focus:true, accessible_name:app.get_name()});
            button.set_child(app.create_icon_texture(40));
            if (app.get_state() === Shell.AppState.RUNNING) button.add_style_class_name('elvora-running');
            button.connect('notify::hover',()=>this._animateButton(button,button.hover && this._interface.get_boolean('enable-animations') ? 1.10 : 1));
            button.connect('clicked',()=>app.activate());
            this._dock.add_child(button);
        }
        const launcher = new St.Button({style_class:'elvora-dock-button',can_focus:true,accessible_name:'Applications'});
        launcher.set_child(new St.Icon({icon_name:'view-app-grid-symbolic',icon_size:30}));
        launcher.connect('clicked',()=>Main.overview.showApps());
        this._dock.add_child(launcher);
        this._position();
    }
    disable() {
        for (const [obj,id] of this._signals ?? []) obj.disconnect(id);
        this._signals = [];
        if (this._dock) { Main.layoutManager.removeChrome(this._dock); this._dock.destroy(); this._dock=null; }
        this._apps=null; this._settings=null; this._interface=null;
    }
}
DOCKJS
cat > "$dock/stylesheet.css" <<'DOCKCSS'
.elvora-floating-dock { padding: 7px 10px; spacing: 5px; background-color: rgba(18,30,49,0.76); border: 1px solid rgba(140,170,215,0.45); border-radius: 8px 18px 8px 18px; box-shadow: 0 5px 18px rgba(0,0,0,0.35); }
.elvora-dock-button { padding: 7px; border-radius: 11px; }
.elvora-dock-button:hover, .elvora-dock-button:focus { background-color: rgba(86,133,245,0.30); }
.elvora-running { border-bottom: 2px solid #83aaff; }
DOCKCSS
# Verify both extensions have valid metadata and JavaScript source files.
chroot "$root" python3 -c 'import json,pathlib; p=pathlib.Path("/usr/share/gnome-shell/extensions"); [(json.loads((p/u/"metadata.json").read_text()),(p/u/"extension.js").stat()) for u in ("elvora-edge@elvora.os","elvora-dock@elvora.os")]'
# Part 31: publish shared design tokens and validate installed visual assets.
cat > "$root/usr/share/elvora/design-tokens.json" <<'TOKENS'
{"name":"Elvora Soft Edge","version":1,"colors":{"accent":"#5685F5","midnight":"#17243B","light":"#F2F5FF"},"radius":{"window":[7,16,7,16],"panel":[4,10,4,10],"dock":[8,18,8,18],"control":[4,9,4,9]},"spacing":[4,8,12,16,24,32],"iconSize":40}
TOKENS
chroot "$root" python3 -c 'import json,pathlib,xml.etree.ElementTree as ET; p=pathlib.Path("/usr/share/elvora"); t=json.loads((p/"design-tokens.json").read_text()); assert len(t["radius"]["window"])==4; icons=list(pathlib.Path("/usr/share/icons/Elvora-Edge/scalable/apps").glob("*.svg")); assert len(icons)>=17; [ET.parse(i) for i in icons]; ET.parse("/usr/share/backgrounds/elvora/edge.svg"); print("ELVORA_DESIGN_ASSETS_OK")'
# Check GTK CSS using the actual target GTK libraries without starting a display.
cat > "$root/usr/share/elvora/check-gtk.py" <<'PY'
import gi
import sys
gi.require_version("Gtk", sys.argv[1])
from gi.repository import Gtk
provider = Gtk.CssProvider()
errors = []
provider.connect("parsing-error", lambda p, section, error: errors.append(str(error)))
provider.load_from_path("/etc/skel/.config/gtk-" + sys.argv[1] + "/gtk.css")
if errors:
    raise SystemExit("\n".join(errors))
print("ELVORA_GTK_" + sys.argv[1] + "_CSS_OK")
PY
chroot "$root" python3 /usr/share/elvora/check-gtk.py 4.0
chroot "$root" python3 /usr/share/elvora/check-gtk.py 3.0
cat > "$root/usr/share/elvora/glass.json" <<'GLASS'
{"version":1,"panel":{"radius":24,"opacity":0.76},"dock":{"radius":30,"opacity":0.76},"popup":{"opacity":0.88},"fallback":"translucent surface without blur"}
GLASS
chroot "$root" python3 -m json.tool /usr/share/elvora/glass.json >/dev/null
cat > "$root/usr/share/elvora/animations.json" <<'MOTION'
{"version":1,"dock":{"enterMs":220,"exitMs":160,"hoverMs":140,"hoverScale":1.1,"slidePx":14},"reducedMotion":"org.gnome.desktop.interface enable-animations","windows":"native Mutter","workspaces":"native GNOME Shell"}
MOTION
chroot "$root" python3 -m json.tool /usr/share/elvora/animations.json >/dev/null
# Part 35: preserve native three-finger GNOME gestures; add discrete four-finger actions.
gest="$root/usr/share/gnome-shell/extensions/elvora-gestures@elvora.os"
install -d "$gest"
printf '{"uuid":"elvora-gestures@elvora.os","name":"Elvora Gestures","description":"Four-finger workspace and application gestures","shell-version":["%s"],"version":1}\n' "$major" > "$gest/metadata.json"
cat > "$gest/extension.js" <<'GESTJS'
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
export default class ElvoraGestures extends Extension {
    enable() {
        this._tracking = false;
        this._signal = global.stage.connect('captured-event', (_stage,event)=>this._event(event));
    }
    _event(event) {
        if (event.type() !== Clutter.EventType.TOUCHPAD_SWIPE)
            return Clutter.EVENT_PROPAGATE;
        const phase = event.get_gesture_phase();
        if (phase === Clutter.TouchpadGesturePhase.BEGIN) {
            this._tracking = event.get_touchpad_gesture_finger_count() === 4 &&
                Main.actionMode === 1 && !Main.overview.visible;
            this._x = 0; this._y = 0;
        }
        if (!this._tracking) return Clutter.EVENT_PROPAGATE;
        if (phase === Clutter.TouchpadGesturePhase.UPDATE) {
            const [dx,dy] = event.get_gesture_motion_delta();
            this._x += dx; this._y += dy;
        } else if (phase === Clutter.TouchpadGesturePhase.END) {
            this._tracking = false;
            if (Math.abs(this._x) >= 100 && Math.abs(this._x) > Math.abs(this._y)*1.3) {
                const ws = global.workspace_manager.get_active_workspace();
                const target = ws.get_neighbor(this._x < 0 ? Meta.MotionDirection.RIGHT : Meta.MotionDirection.LEFT);
                if (target !== ws) target.activate(global.get_current_time());
            } else if (Math.abs(this._y) >= 100 && Math.abs(this._y) > Math.abs(this._x)*1.3) {
                if (this._y < 0) Main.overview.showApps();
                else Main.overview.show();
            }
        } else if (phase === Clutter.TouchpadGesturePhase.CANCEL) {
            this._tracking = false;
        }
        return Clutter.EVENT_STOP;
    }
    disable() {
        if (this._signal) global.stage.disconnect(this._signal);
        this._signal = 0; this._tracking = false;
    }
}
GESTJS
sed -i "s/import Meta from 'gi:\/\/Meta';/import Meta from 'gi:\/\/Meta';\nimport Shell from 'gi:\/\/Shell';/;s/Main.actionMode === 1/Main.actionMode === Shell.ActionMode.NORMAL/" "$gest/extension.js"
cat > "$root/usr/share/elvora/gestures.json" <<'GESTJSON'
{"version":1,"threeFinger":"native GNOME interactive gestures","fourFinger":{"left":"next workspace","right":"previous workspace","up":"applications","down":"overview"},"threshold":100,"axisDominance":1.3,"customTracking":"discrete on release"}
GESTJSON
chroot "$root" python3 -m json.tool /usr/share/elvora/gestures.json >/dev/null
chroot "$root" python3 -m json.tool /usr/share/gnome-shell/extensions/elvora-gestures@elvora.os/metadata.json >/dev/null
# Part 36: read-only discovery of kernel-exposed haptic capabilities.
cat > "$root/usr/local/bin/elvora-haptics" <<'HAPTICS'
#!/usr/bin/python3
import argparse
import json
import pathlib
import tempfile

def discover(root):
    devices = []
    for event in sorted(root.glob("event*")):
        device = event / "device"
        try:
            name = (device / "name").read_text().strip()
            words = (device / "capabilities" / "ev").read_text().split()
            # Kernel bitmap words are native unsigned long, high word first.
            import struct
            bits = 0
            for word in words:
                bits = (bits << (8 * struct.calcsize("L"))) | int(word, 16)
            ff = bool(bits & (1 << 21))
            if ff or "touchpad" in name.lower() or "trackpad" in name.lower():
                devices.append({"event":event.name,"name":name,"force_feedback":ff,
                                "touchpad_candidate":any(x in name.lower() for x in ("touchpad","trackpad")),
                                "haptic_click_verified":False})
        except (OSError, ValueError):
            continue
    return devices

def self_test():
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        d = root / "event0" / "device"
        (d / "capabilities").mkdir(parents=True)
        (d / "name").write_text("Test Touchpad")
        (d / "capabilities" / "ev").write_text("200000")
        result = discover(root)
        assert len(result) == 1 and result[0]["force_feedback"]
        assert not result[0]["haptic_click_verified"]
        (d / "capabilities" / "ev").write_text("3")
        assert not discover(root)[0]["force_feedback"]
    print("ELVORA_HAPTICS_SELF_TEST_OK")

parser = argparse.ArgumentParser()
parser.add_argument("--self-test", action="store_true")
args = parser.parse_args()
if args.self_test:
    self_test()
else:
    print(json.dumps({"devices":discover(pathlib.Path("/sys/class/input")),
                      "backend":"kernel capability discovery",
                      "ui_feedback":"disabled until verified device backend"},indent=2))
HAPTICS
chmod 0755 "$root/usr/local/bin/elvora-haptics"
cat > "$root/usr/share/elvora/haptics.json" <<'HAPTICJSON'
{"version":1,"policy":"verified-device-only","uiFeedback":false,"fallback":"native hardware click","discoveryCommand":"elvora-haptics","plannedEvents":["dock-activation","workspace-switch","snap","toggle"]}
HAPTICJSON
chroot "$root" /usr/local/bin/elvora-haptics --self-test
chroot "$root" python3 -m json.tool /usr/share/elvora/haptics.json >/dev/null
# Part 37: compositor-native window geometry via keyboard shortcuts.
win="$root/usr/share/gnome-shell/extensions/elvora-windows@elvora.os"
install -d "$win/schemas"
printf '{"uuid":"elvora-windows@elvora.os","name":"Elvora Window Management","description":"Keyboard snap layouts","shell-version":["%s"],"version":1,"settings-schema":"org.gnome.shell.extensions.elvora-windows"}\n' "$major" > "$win/metadata.json"
cat > "$win/schemas/org.gnome.shell.extensions.elvora-windows.gschema.xml" <<'SCHEMA'
<schemalist><schema id="org.gnome.shell.extensions.elvora-windows" path="/org/gnome/shell/extensions/elvora-windows/">
<key name="snap-left" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;Left']</default></key>
<key name="snap-right" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;Right']</default></key>
<key name="snap-top" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;Up']</default></key>
<key name="snap-bottom" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;Down']</default></key>
<key name="snap-top-left" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;7']</default></key>
<key name="snap-top-right" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;9']</default></key>
<key name="snap-bottom-left" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;1']</default></key>
<key name="snap-bottom-right" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;3']</default></key>
<key name="snap-center" type="as"><default>['&lt;Super&gt;&lt;Alt&gt;5']</default></key>
</schema></schemalist>
SCHEMA
chroot "$root" glib-compile-schemas --strict "/usr/share/gnome-shell/extensions/elvora-windows@elvora.os/schemas"
cat > "$win/extension.js" <<'WINJS'
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
const layouts = {
    left:[0,0,.5,1], right:[.5,0,.5,1], top:[0,0,1,.5], bottom:[0,.5,1,.5],
    'top-left':[0,0,.5,.5], 'top-right':[.5,0,.5,.5],
    'bottom-left':[0,.5,.5,.5], 'bottom-right':[.5,.5,.5,.5], center:[.15,.1,.7,.8]
};
export default class ElvoraWindows extends Extension {
    enable() {
        this._keys=[];
        this._settings=this.getSettings();
        for (const [name,layout] of Object.entries(layouts)) {
            const key='snap-'+name;
            Main.wm.addKeybinding(key,this._settings,Meta.KeyBindingFlags.NONE,Shell.ActionMode.NORMAL,()=>this._snap(layout));
            this._keys.push(key);
        }
    }
    _snap([x,y,w,h]) {
        const win=global.display.focus_window;
        if (!win || win.get_window_type() !== Meta.WindowType.NORMAL || win.is_fullscreen() || !win.allows_resize() || !win.allows_move()) return;
        const area=win.get_work_area_current_monitor();
        win.unmaximize(Meta.MaximizeFlags.BOTH);
        const left=Math.round(area.width*x), top=Math.round(area.height*y);
        win.move_resize_frame(true,area.x+left,area.y+top,Math.round(area.width*(x+w))-left,Math.round(area.height*(y+h))-top);
    }
    disable() {
        for (const key of this._keys ?? []) Main.wm.removeKeybinding(key);
        this._keys=[]; this._settings=null;
    }
}
WINJS
chroot "$root" python3 -m json.tool /usr/share/gnome-shell/extensions/elvora-windows@elvora.os/metadata.json >/dev/null
chroot "$root" dconf update
chroot "$root" systemctl enable gdm3.service
chroot "$root" systemctl set-default graphical.target
chroot "$root" /usr/local/bin/elvora-compositor --version
chroot "$root" /usr/local/bin/elvora-compositor --self-test
chroot "$root" /usr/local/bin/elvora-compositor --window-test
chroot "$root" /usr/local/bin/elvora-compositor --input-test
chroot "$root" /usr/local/bin/elvora-compositor --display-test
chroot "$root" /usr/local/bin/elvora-compositor --gpu-test
chroot "$root" /usr/local/bin/elvora-compositor --gesture-test
chroot "$root" /usr/local/bin/elvora-compositor --xwayland-probe
chroot "$root" dpkg-query -W gdm3 gnome-shell gnome-session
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
test "$(elvora version)" = "Elvora OS 0.0.37-dev"
elvora ipc version | grep -F '0.0.37-dev'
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
grub-mkrescue -o "$base/output/elvora-os-0.0.37-dev-part37-amd64.iso" "$iso"
cd "$base/output"
sha256sum *.iso > SHA256SUMS
