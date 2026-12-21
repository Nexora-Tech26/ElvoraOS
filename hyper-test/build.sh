#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
# Runs only in the isolated privileged Arch Linux build container.
[[ $(id -u) == 0 ]] || { echo "Run inside the build container as root" >&2; exit 1; }
out=${1:-/output}
mkdir -p "$out"
work=$(mktemp -d /tmp/hyper-build.XXXXXX)
cd "$work"
pacman-key --init
pacman-key --populate archlinux
# CachyOS official ISO CI signing key and repository.
pacman-key --recv-keys F3B607488DB35A47 --keyserver keyserver.ubuntu.com
pacman-key --lsign-key F3B607488DB35A47
sed -i '/^\[core\]$/i[cachyos]\nServer = https://mirror.cachyos.org/repo/$arch/$repo\n' /etc/pacman.conf
pacman -Syu --needed --noconfirm archiso cachyos-keyring mkinitcpio-archiso git squashfs-tools grub paru sudo base-devel xorriso
pacman-key --populate cachyos

git clone https://github.com/CachyOS/CachyOS-Live-ISO.git cachy
git -C cachy checkout --detach 03b8f5ea37907f2cd9b1752d83e1d26b5358684f
git clone https://github.com/caelestia-dots/caelestia.git dots
git -C dots checkout --detach 0cbe0a172f9a33782a9e37ea66a702688a51441b
profile="$work/cachy/archiso"
root="$profile/airootfs"

# Use the full official live hardware package list minus the KDE desktop and installers.
grep -Ev '^(alacritty|bluedevil|breeze-gtk|cachyos-calamares|cachyos-cli-installer-new|cachyos-hello|cachyos-kde-settings|dolphin|kate|kcalc|kde-gtk-config|kinfocenter|konsole|kscreen|kxkb2locale1|partitionmanager|plasma-.*|polkit-kde-agent|spectacle)$' \
    "$profile/packages_desktop.x86_64" > "$profile/packages.x86_64"
cat >> "$profile/packages.x86_64" <<'PACKAGES'
hyprland
xdg-desktop-portal-hyprland
xdg-desktop-portal-gtk
caelestia-shell
caelestia-cli
foot
fish
thunar
gvfs
micro
ttf-jetbrains-mono-nerd
noto-fonts-emoji
adwaita-cursors
adw-gtk-theme
papirus-icon-theme
gnome-keyring
polkit-gnome
bluez
bluez-utils
pipewire-audio
pwvucontrol
wl-clipboard
cliphist
trash-cli
jq
hyprpicker
ydotool
gammastep
geoclue
xdg-user-dirs
grim
slurp
swappy
playerctl
fastfetch
btop
PACKAGES
sort -u -o "$profile/packages.x86_64" "$profile/packages.x86_64"

# Resolve AUR-only packages and their dependencies as an unprivileged builder.
# paru is the upstream recommended installation method for Caelestia.
useradd -m -s /bin/bash builder
printf 'builder ALL=(root) NOPASSWD: /usr/bin/pacman\n' > /etc/sudoers.d/hyper-builder
chmod 0440 /etc/sudoers.d/hyper-builder
install -d -o builder -g builder /tmp/hyper-packages
printf '\nPKGDEST=/tmp/hyper-packages\nMAKEFLAGS="-j2"\n' >> /etc/makepkg.conf
missing=()
while IFS= read -r pkg; do
    pacman -Si "$pkg" >/dev/null 2>&1 || missing+=("$pkg")
done < "$profile/packages.x86_64"
if (( ${#missing[@]} )); then
    printf 'AUR packages: %s\n' "${missing[*]}"
    sudo -H -u builder paru -S --needed --noconfirm --skipreview "${missing[@]}"
    shopt -s nullglob
    packages=(/tmp/hyper-packages/*.pkg.tar.zst /tmp/hyper-packages/*.pkg.tar.xz)
    (( ${#packages[@]} )) || { echo "No AUR package archives collected" >&2; exit 1; }
    repo-add /tmp/hyper-packages/hyper-local.db.tar.gz "${packages[@]}"
    # Only the ephemeral local builder repository may contain unsigned packages.
    cat >> "$profile/pacman.conf" <<'PACMAN'

[hyper-local]
SigLevel = Optional
Server = file:///tmp/hyper-packages
PACMAN
fi

# Retain the upstream bootloader and CachyOS kernel layout.
cp /usr/share/pacman/keyrings/cachyos.gpg "$work/cachyos.gpg"
curl -fL --retry 3 https://raw.githubusercontent.com/CachyOS/CachyOS-PKGBUILDS/master/cachyos-mirrorlist/cachyos-mirrorlist \
    -o "$root/etc/pacman.d/cachyos-mirrorlist"
ln -sf /dev/null "$root/etc/systemd/system/cachyos-rate-mirrors.timer"
rm -f "$root/etc/systemd/system/display-manager.service" \
      "$root/etc/systemd/system/multi-user.target.wants/sshd.service"
rm -rf "$root/etc/plasmalogin.conf.d" "$root/etc/skel/.config"
mkdir -p "$root/etc/skel/.config/caelestia"
for app in hypr foot fastfetch btop micro; do
    cp -a "$work/dots/$app" "$root/etc/skel/.config/$app"
done
cp -a "$work/dots/thunar" "$root/etc/skel/.config/Thunar"
# Use upstream config overrides instead of editing Caelestia's Hyprland files.
cat > "$root/etc/skel/.config/caelestia/hypr-vars.lua" <<'LUA'
return { cursorTheme = "Adwaita", editor = "foot micro" }
LUA
cat > "$root/etc/skel/.bash_profile" <<'PROFILE'
[[ -f ~/.bashrc ]] && . ~/.bashrc
if [[ $USER == liveuser && $(tty) == /dev/tty1 && -z ${WAYLAND_DISPLAY:-} ]]; then
    export XDG_SESSION_TYPE=wayland XDG_CURRENT_DESKTOP=Hyprland
    export XDG_SESSION_DESKTOP=Hyprland
    mkdir -p "$HOME/.local/state/caelestia" "$HOME/Pictures/Wallpapers"
    # The upstream dotfiles launch Caelestia automatically inside Hyprland.
    if [[ ! -e "$HOME/.local/state/caelestia/scheme.json" ]]; then
        caelestia scheme set -n caelestia || true
    fi
    exec Hyprland
fi
PROFILE
printf 'Experimental CachyOS / Hyprland / Caelestia Live ISO. No disk installer.\n' > "$root/etc/motd"
printf 'hyper-test\n' > "$root/etc/edition-tag"
date +%y%m%d > "$root/etc/version-tag"
ln -sf /usr/lib/systemd/system/multi-user.target "$root/etc/systemd/system/default.target"
sed -i 's/^iso_name=.*/iso_name="elvora-hyper-test"/;s/^iso_application=.*/iso_application="Elvora Hyper experimental live environment"/' "$profile/profiledef.sh"
# Keep upstream source/license notices in the image.
install -Dm644 "$work/dots/LICENSE" "$root/usr/share/licenses/elvora-hyper-test/CAELESTIA-LICENSE"
install -Dm644 "$work/cachy/LICENSE" "$root/usr/share/licenses/elvora-hyper-test/CACHYOS-ISO-LICENSE"
printf '%s\n' 'https://github.com/CachyOS/CachyOS-Live-ISO/tree/03b8f5ea37907f2cd9b1752d83e1d26b5358684f' 'https://github.com/caelestia-dots/caelestia/tree/0cbe0a172f9a33782a9e37ea66a702688a51441b' > "$root/usr/share/licenses/elvora-hyper-test/SOURCES"
mkarchiso -v -w "$work/build" -o "$out" "$profile"

# Fail rather than publishing an image missing the requested desktop packages.
shopt -s nullglob
isos=("$out"/*.iso)
(( ${#isos[@]} == 1 ))
pkglist="$work/build/iso/arch/pkglist.x86_64.txt"
for pkg in linux-cachyos hyprland caelestia-shell caelestia-cli; do
    grep -Eq "^$pkg[[:space:]]" "$pkglist"
done
cp "$pkglist" "$out/packages.txt"
xorriso -indev "${isos[0]}" -report_el_torito plain > "$out/boot-report.txt" 2>&1
(cd "$out"; sha256sum ./*.iso > SHA256SUMS)
ls -lh "$out"
