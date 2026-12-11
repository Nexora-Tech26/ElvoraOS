#!/usr/bin/env bash
set -Eeuo pipefail
export DEBIAN_FRONTEND=noninteractive
base="$(pwd)"
work="$(mktemp -d)"
root="$work/root"
iso="$work/iso"
cleanup(){ for p in dev/pts dev proc sys; do mountpoint -q "$root/$p" && umount "$root/$p" || true; done; rm -rf -- "$work"; }
trap cleanup EXIT
mkdir -p "$root" "$iso/casper" "$iso/boot/grub" "$base/output"
debootstrap --arch=amd64 --variant=minbase resolute "$root" https://archive.ubuntu.com/ubuntu/
for p in dev proc sys; do mount --bind "/$p" "$root/$p"; done
mount --bind /dev/pts "$root/dev/pts"
printf '#!/bin/sh\nexit 101\n' > "$root/usr/sbin/policy-rc.d"
chmod +x "$root/usr/sbin/policy-rc.d"
printf 'deb https://archive.ubuntu.com/ubuntu/ resolute main restricted universe multiverse\ndeb https://archive.ubuntu.com/ubuntu/ resolute-updates main restricted universe multiverse\ndeb https://security.ubuntu.com/ubuntu/ resolute-security main restricted universe multiverse\n' > "$root/etc/apt/sources.list"
chroot "$root" apt-get update
chroot "$root" apt-get install -y --no-install-recommends linux-generic linux-firmware libgl1-mesa-dri libegl-mesa0 libgbm1 mesa-vulkan-drivers libvulkan1 vulkan-tools libwayland-client0 libwayland-server0 wayland-protocols libinput-tools libxkbcommon0 libdrm2 edid-decode casper systemd-sysv libpam-systemd libpam-pwquality accountsservice sudo locales network-manager systemd-resolved systemd-timesyncd dbus bluez upower power-profiles-daemon pipewire wireplumber pipewire-pulse alsa-utils apparmor apparmor-utils nftables polkitd pkexec mokutil btrfs-progs cryptsetup parted dosfstools e2fsprogs pciutils usbutils curl ca-certificates nano
chroot "$root" locale-gen en_US.UTF-8
echo LANG=en_US.UTF-8 > "$root/etc/default/locale"
echo elvora > "$root/etc/hostname"
rm -f "$root/etc/os-release"
printf 'NAME="Elvora OS"\nPRETTY_NAME="Elvora OS 0.0.7-dev"\nID=elvora\nID_LIKE="ubuntu debian"\nVERSION_ID="0.0.7"\nUBUNTU_CODENAME=resolute\n' > "$root/etc/os-release"
echo 'Welcome to Elvora OS - Part 7 foundation preview' > "$root/etc/issue"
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
 "version ") echo 'Elvora OS 0.0.7-dev' ;;
 *) echo 'Usage: elvora {security|session|user|system|storage|graphics|version}; session: list/status/seats/lock; user: list/info/groups'; exit 2 ;;
esac
CLI
chmod 0755 "$root/usr/local/bin/elvora"
bash -n "$root/usr/local/bin/elvora"
chroot "$root" /usr/local/bin/elvora version | grep -Fx "Elvora OS 0.0.7-dev"
chroot "$root" /usr/local/bin/elvora user list
chroot "$root" /usr/local/bin/elvora system info
chroot "$root" dpkg-query -W libegl-mesa0 libgbm1 mesa-vulkan-drivers libwayland-server0 libdrm2 libinput-tools
chroot "$root" /usr/local/bin/elvora graphics status
chroot "$root" systemctl enable apparmor nftables
printf 'net.ipv4.conf.all.accept_redirects = 0\nnet.ipv6.conf.all.accept_redirects = 0\nnet.ipv4.conf.all.send_redirects = 0\n' > "$root/etc/sysctl.d/90-elvora-security.conf"
chroot "$root" apt-get clean
rm -f "$root/usr/sbin/policy-rc.d"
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
set timeout=5
menuentry "Elvora OS - Live" {
 linux /casper/vmlinuz boot=casper username=elvora hostname=elvora noprompt ---
 initrd /casper/initrd
}
menuentry "Elvora OS - Diagnostics" {
 linux /casper/vmlinuz boot=casper username=elvora hostname=elvora console=tty0 console=ttyS0,115200n8 nomodeset ---
 initrd /casper/initrd
}
EOF
grub-mkrescue -o "$base/output/elvora-os-0.0.7-dev-part7-amd64.iso" "$iso"
cd "$base/output"
sha256sum *.iso > SHA256SUMS
