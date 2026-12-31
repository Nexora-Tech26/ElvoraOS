#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
part=152
source build/architecture.sh
[[ "$(uname -m)" == "$host_machine" ]] || { echo "Use a native $arch build runner" >&2; exit 2; }
python3 build/manage-patches.py
out="$PWD/foundation-output"
mkdir -p "$out"
# Refuse to mix artifacts from different runs.
if compgen -G "$out/ElvoraOS-Part*-*.iso" >/dev/null; then echo "Use a clean output directory" >&2; exit 2; fi
work="$(mktemp -d)"
cleanup() {
  local result=$?
  trap - EXIT
  sudo umount -R "$work/root/dev" 2>/dev/null || true
  sudo umount "$work/root/proc" 2>/dev/null || true
  sudo umount "$work/root/sys" 2>/dev/null || true
  local mounts
  if ! mounts="$(findmnt -rn -o TARGET)"; then
    echo "Cleanup: cannot inspect mounts; preserving $work" >&2
    return 1
  fi
  if printf '%s\n' "$mounts" | awk -v p="$work" '$0 == p || index($0,p "/") == 1 { found=1 } END { exit !found }'; then
    echo "Cleanup: mounts remain under $work; refusing recursive removal" >&2
    return 1
  fi
  sudo rm -rf --one-file-system -- "$work"
  return "$result"
}
trap cleanup EXIT
root="$work/root"
bash build/de-foundation.sh "$work/de"
bash build/install-qt.sh "$work/qt-stage" "$work"
sudo debootstrap --arch="$arch" resolute "$root" "$mirror/"
sudo chroot "$root" dpkg --print-architecture | grep -Fx "$arch"
sudo cp /etc/resolv.conf "$root/etc/resolv.conf"
printf '%s\n' "deb $mirror resolute main universe restricted multiverse" "deb $mirror resolute-updates main universe restricted multiverse" "deb $security resolute-security main universe restricted multiverse" | sudo tee "$root/etc/apt/sources.list"
sudo unshare --mount --propagation private bash build/install-files.sh "$root" "$work/files-builder" "$out"
sudo rm -rf --one-file-system -- "$work/files-builder"
sudo mount --rbind /dev "$root/dev"
sudo mount --make-rslave "$root/dev"
sudo mount -t proc proc "$root/proc"
sudo mount -t sysfs sys "$root/sys"
sudo chroot "$root" apt-get update
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends squashfs-tools xz-utils fdisk dosfstools e2fsprogs linux-image-generic linux-firmware casper tzdata locales plymouth plymouth-theme-spinner fonts-dejavu-core systemd-sysv systemd-boot-efi systemd-boot-tools tpm2-tools cryptsetup cryptsetup-initramfs systemd-cryptsetup gnome-shell gnome-session gdm3 upower power-profiles-daemon dconf-cli fontconfig zenity curl ca-certificates network-manager bluez gnome-settings-daemon pipewire wireplumber python3-gi python3-gi-cairo python3-dbus gir1.2-gdkpixbuf-2.0 gir1.2-gtk-3.0 gir1.2-gtk-4.0 gir1.2-adw-1 adwaita-icon-theme hicolor-icon-theme gtk-update-icon-cache sudo dbus-user-session xwayland x11-utils gnome-console nautilus gnome-control-center gnome-calculator gnome-calendar gnome-clocks gnome-text-editor gnome-weather gnome-system-monitor gnome-disk-utility gnome-software loupe file-roller gnome-characters gnome-contacts gnome-maps gnome-music totem flatpak gnome-software-plugin-flatpak gnome-shell-extension-manager libreoffice-writer libreoffice-calc libreoffice-impress libreoffice-gtk3 sound-theme-freedesktop xdg-desktop-portal xdg-desktop-portal-gnome xdg-desktop-portal-gtk
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-files/*.deb'
sudo chroot "$root" dpkg-query -W -f='${Version}\n' nautilus | tee "$out/files-version.txt" | grep -F '+elvora127'
python3 tests/part125-gate.py "$root/usr/bin/nautilus" | tee "$out/files-ui.txt"
python3 tests/part126-gate.py "$root/usr/bin/nautilus" | tee "$out/files-geometry.txt"
sudo rm -r "$root/tmp/elvora-files"
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-settings/*.deb'
sudo chroot "$root" dpkg-query -W -f='${Version}\n' gnome-control-center | tee "$out/settings-version.txt" | grep -F '+elvora130'
sudo rm -r "$root/tmp/elvora-settings"
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-calculator/*.deb'
sudo chroot "$root" dpkg-query -W -f='${Version}\n' gnome-calculator | tee "$out/calculator-version.txt" | grep -F '+elvora131'
sudo rm -r "$root/tmp/elvora-calculator"
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-clocks/*.deb'
sudo chroot "$root" dpkg-query -W -f='${Version}\n' gnome-clocks | tee "$out/clocks-version.txt" | grep -F '+elvora132'
sudo rm -r "$root/tmp/elvora-clocks"
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-gallery/*.deb'
sudo chroot "$root" dpkg-query -W -f='${Version}\n' loupe | tee "$out/gallery-version.txt" | grep -F '+elvora135'
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-137/*.deb'
for app in gnome-console gnome-text-editor; do
  sudo chroot "$root" dpkg-query -W -f='${Version}\n' "$app" | tee "$out/$app-version.txt" | grep -F '+elvora137'
done
for app in gnome-system-monitor gnome-disk-utility gnome-characters gnome-maps; do
  sudo chroot "$root" dpkg-query -W -f='${Version}\n' "$app" | tee "$out/$app-version.txt" | grep -F '+elvora138'
done
sudo rm -r "$root/tmp/elvora-137"
sudo rm -r "$root/tmp/elvora-gallery"
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-weather/*.deb'
sudo chroot "$root" dpkg-query -W -f='${Version}\n' gnome-weather | tee "$out/weather-version.txt" | grep -F '+elvora133'
sudo rm -r "$root/tmp/elvora-weather"
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive bash -ec 'apt-get install -y --no-install-recommends /tmp/elvora-134/*.deb'
for app in calendar contacts; do
  sudo chroot "$root" dpkg-query -W -f='${Version}\n' "gnome-$app" | tee "$out/$app-version.txt" | grep -F '+elvora134'
done
sudo rm -r "$root/tmp/elvora-134"
# Install available GNOME applications; report unavailable archive packages.
for pkg in papers gnome-snapshot gnome-sound-recorder gnome-font-viewer gnome-logs baobab; do
  if sudo chroot "$root" apt-cache show "$pkg" >/dev/null 2>&1; then
    sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$pkg"
  else
    echo "GNOME application unavailable: $pkg"
  fi
done
bash build/install-firefox.sh "$root"
# Part 139: system defaults only. Locate Mozilla's actual application directory.
ff=$(sudo chroot "$root" dpkg-query -L firefox | awk '/^\/usr\/.*\/omni.ja$/ && !/\/browser\// {sub("/omni.ja$",""); print}')
[[ "$ff" == /usr/*/firefox ]] && sudo test -f "$root$ff/omni.ja" || exit 1
office=/usr/lib/libreoffice/share/registry
sudo chroot "$root" test -s "$office/main.xcd"
sudo install -Dm644 image/ubuntu/office/elvora.js "$root$ff/defaults/pref/elvora.js"
sudo chroot "$root" tee "$office/elvora.xcd" < image/ubuntu/office/elvora.xcd >/dev/null
sudo chroot "$root" cat "$office/elvora.xcd" | cmp - image/ubuntu/office/elvora.xcd
sudo cmp "$root$ff/defaults/pref/elvora.js" image/ubuntu/office/elvora.js
bash build/install-app-suite.sh "$root" "$out"
bash build/install-installer.sh "$root"
bash build/install-oobe.sh "$root"
sudo install -Dm755 image/ubuntu/slim/elvora-install-office "$root/usr/local/bin/elvora-install-office"
sudo chroot "$root" systemctl enable gdm3 NetworkManager
sudo rm -f "$root/etc/os-release"
printf 'NAME="Elvora OS"\nPRETTY_NAME="Elvora OS 0.1.0-dev"\nID=elvora\nID_LIKE="ubuntu debian"\nVERSION_ID="0.1.0-dev"\nUBUNTU_CODENAME=resolute\n' | sudo tee "$root/usr/lib/os-release"
sudo ln -s ../usr/lib/os-release "$root/etc/os-release"
sudo install -Dm644 image/ubuntu/material-expressive/elvora_icons.py "$root/usr/lib/python3/dist-packages/elvora_icons.py"
python3 image/ubuntu/material-expressive/elvora_icons.py "$work/Elvora"
sudo cp -R "$work/Elvora" "$root/usr/share/icons/"
bash build/install-sweet.sh "$root" "$work"
sudo test -s "$root/usr/share/icons/Elvora/scalable/apps/system-software-install.svg"
bash build/install-blur.sh "$root" "$work" "$out"
bash build/install-openbar.sh "$root" "$work" "$out"
bash build/install-kiwi.sh "$root" "$work" "$out"
bash build/install-global-menu.sh "$root" "$work" "$out"
bash build/install-rounded-corners.sh "$root" "$work" "$out"
bash build/install-meowterial.sh "$root" "$work" "$out"
sudo install -Dm755 image/ubuntu/elvora-boot-status "$root/usr/local/bin/elvora-boot-status"
sudo chroot "$root" test -s "/usr/lib/systemd/boot/efi/systemd-boot${efi_arch}.efi"
sudo chroot "$root" /usr/local/bin/elvora-boot-status > "$out/boot-inventory-build-host.json"
sudo install -Dm755 image/ubuntu/elvora-reset-panel "$root/usr/local/bin/elvora-reset-panel"
for uuid in elvora-launcher@nexora-tech26 elvora-panel-layout@nexora-tech26 elvora-notifications@nexora-tech26 elvora-lock-screen@nexora-tech26; do
  for file in metadata.json extension.js stylesheet.css; do
    sudo install -Dm644 "image/ubuntu/extensions/$uuid/$file" "$root/usr/share/gnome-shell/extensions/$uuid/$file"
  done
done
# Part 88: ship the shared foundation and apply scoped geometry to legacy UI.
node build/generate-expressive.mjs "$work/expressive"
sudo install -Dm644 image/ubuntu/material-expressive/foundation.mjs "$root/usr/share/elvora/material-expressive/foundation.mjs"
sudo install -Dm644 image/ubuntu/material-expressive/motion.mjs "$root/usr/share/elvora/material-expressive/motion.mjs"
# GJS module imports resolve relative to the installed extension.
for file in foundation.mjs motion.mjs shapes.mjs components.mjs frame.mjs attachment.mjs work-area.mjs monitor-layout.mjs workspaces.mjs calendar-layout.mjs control-layout.mjs notification-layout.mjs media-layout.mjs power-layout.mjs start-layout.mjs system-menu-layout.mjs global-menu-layout.mjs notch-layout.mjs part114-motion.mjs folder-layout.mjs; do
  sudo install -Dm644 "image/ubuntu/material-expressive/$file" "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/$file"
done
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/motion-driver.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/motion-driver.js"
# Part 91: original vector geometry library, Cairo surface and owned CSS fallback.
node build/generate-shapes.mjs "$work/shapes"
sudo install -Dm644 image/ubuntu/material-expressive/shapes.mjs "$root/usr/share/elvora/material-expressive/shapes.mjs"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/shape-surface.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/shape-surface.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-renderer.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/frame-renderer.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/attached-panel.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/attached-panel.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/work-area-reservation.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/work-area-reservation.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/frame-state.mjs "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/frame-state.mjs"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/workspace-rail.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/workspace-rail.js"
for file in calendar-rail.js native-clock-lease.js control-center.js control-backend.js notification-center.js media-backend.js player-controls.js media-panel.js power-backend.js power-panel.js start-panel.js start-backend.js super-lease.js system-menu.js global-menu.js dynamic-notch.js notch-timer.js wave-slider.js workspace-transition.js smooth-scroll.js; do
  sudo install -Dm644 "image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/$file" "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/$file"
done
# Part 92: shared component contract and native Shell/GTK adapters.
node build/generate-components.mjs "$work/components"
sudo install -Dm644 image/ubuntu/material-expressive/components.mjs "$root/usr/share/elvora/material-expressive/components.mjs"
sudo install -Dm644 "$work/components/components.json" "$root/usr/share/elvora/material-expressive/components.json"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/expressive-button.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/expressive-button.js"
sudo install -Dm644 image/ubuntu/material-expressive/gtk_model.py "$root/usr/local/libexec/elvora/material-expressive/gtk_model.py"
# Part 110: importable Python GTK4 widget library; share canonical model/palette.
for file in __init__.py widgets.py style.py containers.py layout_model.py feedback.py feedback_model.py; do
  sudo install -Dm644 "image/ubuntu/material-expressive/python/elvora_material/$file" "$root/usr/lib/python3/dist-packages/elvora_material/$file"
done
sudo cp -a "$work/qt-stage/usr/." "$root/usr/"
sudo install -Dm644 image/ubuntu/material-expressive/gtk4.css "$root/usr/share/elvora/material-expressive/gtk4.css"
if ! sudo test -e "$root/etc/skel/.config/gtk-4.0/gtk.css" && ! sudo test -L "$root/etc/skel/.config/gtk-4.0/gtk.css"; then
  sudo install -Dm644 image/ubuntu/material-expressive/gtk4-import.css "$root/etc/skel/.config/gtk-4.0/gtk.css"
fi
for file in gtk_model.py palette.py gtk4_theme.py; do
  sudo install -Dm644 "image/ubuntu/material-expressive/$file" "$root/usr/lib/python3/dist-packages/elvora_material/$file"
done
sudo install -Dm755 image/ubuntu/material-expressive/elvora-components "$root/usr/local/libexec/elvora/material-expressive/elvora-components"
sudo install -Dm644 image/ubuntu/material-expressive/org.elvora.Components.desktop "$root/usr/share/applications/org.elvora.Components.desktop"

for file in shapes.json shapes.css shape-preview.svg; do
  sudo install -Dm644 "$work/shapes/$file" "$root/usr/share/elvora/material-expressive/$file"
done
cp "$work/shapes/shape-preview.svg" "$out/shape-preview.svg"
# Exercise the generated vector with the runner's librsvg renderer.
rsvg-convert "$work/shapes/shape-preview.svg" -o "$out/shape-preview.png"
test -s "$out/shape-preview.png"

sudo install -Dm644 "$work/expressive/tokens.json" "$root/usr/share/elvora/material-expressive/tokens.json"
sudo install -Dm644 "$work/expressive/shell.css" "$root/usr/share/elvora/material-expressive/shell.css"
sudo tee -a "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/stylesheet.css" < "$work/expressive/shell.css" >/dev/null
sudo tee -a "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/stylesheet.css" < "$work/shapes/shapes.css" >/dev/null
# GTK3 system fallback is available before the session palette service starts.
sudo install -Dm644 image/ubuntu/material-expressive/gtk3_theme.py "$root/usr/local/libexec/elvora/material-expressive/gtk3_theme.py"
sudo python3 image/ubuntu/material-expressive/gtk3_theme.py "$root/usr/share/themes"
# Part 89: local wallpaper palette service and scoped calendar bridge.
sudo install -Dm644 image/ubuntu/material-expressive/palette.py "$root/usr/local/libexec/elvora/material-expressive/palette.py"
sudo install -Dm755 image/ubuntu/material-expressive/elvora-palette "$root/usr/local/libexec/elvora/material-expressive/elvora-palette"
sudo install -Dm644 image/ubuntu/material-expressive/elvora-palette.desktop "$root/etc/xdg/autostart/elvora-palette.desktop"
sudo install -Dm644 image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/palette-bridge.js "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/palette-bridge.js"
sudo chroot "$root" python3 /usr/local/libexec/elvora/material-expressive/elvora-palette --self-test | tee "$out/dynamic-palette-gate.txt"
grep -Fx ELVORA_DYNAMIC_PALETTE_RUNTIME_OK "$out/dynamic-palette-gate.txt"
sudo install -Dm755 image/ubuntu/material-expressive/installed-user-check "$root/usr/local/libexec/elvora/installed-user-check"
printf '%s\n' "$part" | sudo tee "$root/usr/share/elvora/part" >/dev/null
sudo install -Dm644 image/ubuntu/extensions/elvora-launcher@nexora-tech26/taskbar-model.js "$root/usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26/taskbar-model.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-launcher@nexora-tech26/folder-panel.js "$root/usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26/folder-panel.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-launcher@nexora-tech26/window-previews.js "$root/usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26/window-previews.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-launcher@nexora-tech26/prefs.js "$root/usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26/prefs.js"
sudo install -Dm644 image/ubuntu/extensions/elvora-launcher@nexora-tech26/schemas/org.gnome.shell.extensions.elvora-taskbar.gschema.xml "$root/usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26/schemas/org.gnome.shell.extensions.elvora-taskbar.gschema.xml"
sudo chroot "$root" glib-compile-schemas --strict /usr/share/gnome-shell/extensions/elvora-launcher@nexora-tech26/schemas
sudo install -Dm644 image/ubuntu/extensions/elvora-notifications@nexora-tech26/layout.js "$root/usr/share/gnome-shell/extensions/elvora-notifications@nexora-tech26/layout.js"
sudo install -Dm755 image/ubuntu/elvora-appearance "$root/usr/local/bin/elvora-appearance"
sudo install -Dm644 image/ubuntu/elvora-menu-symbolic.svg "$root/usr/share/icons/Elvora/scalable/apps/elvora-menu-symbolic.svg"
sudo install -Dm644 image/ubuntu/elvora-menu-symbolic.svg "$root/usr/share/icons/hicolor/scalable/apps/elvora-menu-symbolic.svg"
sudo chroot "$root" gtk-update-icon-cache -f /usr/share/icons/Elvora
sudo chroot "$root" gtk-update-icon-cache -f /usr/share/icons/hicolor
sudo install -Dm644 image/ubuntu/elvora-appearance.desktop "$root/usr/share/applications/elvora-appearance.desktop"
sudo chroot "$root" python3 -m py_compile /usr/local/bin/elvora-appearance
sudo install -Dm755 image/ubuntu/elvora-material-theme "$root/usr/local/bin/elvora-material-theme"
sudo install -Dm644 image/ubuntu/elvora-material-theme.desktop "$root/usr/share/applications/elvora-material-theme.desktop"
sudo chroot "$root" test -x /usr/local/bin/elvora-material-theme
sudo chroot "$root" bash -n /usr/local/bin/elvora-material-theme
bash build/install-fonts.sh "$root"
sudo mkdir -p "$root/usr/share/glib-2.0/schemas"
printf '%s\n' '[org.gnome.desktop.wm.preferences]' "titlebar-uses-system-font=false" "titlebar-font='Elvora Pixel Bold 11'" "button-layout=':minimize,close'" "action-double-click-titlebar='toggle-maximize'" '[org.gnome.desktop.interface]' "color-scheme='prefer-dark'" "gtk-theme='Sweet-Dark'" "icon-theme='Elvora'" "font-name='Elvora Pixel 11'" "show-battery-percentage=true" "document-font-name='Elvora Pixel 11'" "monospace-font-name='Elvora Pixel Mono 11'" '[org.gnome.desktop.notifications]' "show-in-lock-screen=false" '[org.gnome.shell]' "enabled-extensions=['elvora-launcher@nexora-tech26','blur-my-shell@aunetx','kiwimenu@kemma','elvora-panel-layout@nexora-tech26','global-menu@unmade.space','elvora-notifications@nexora-tech26','elvora-lock-screen@nexora-tech26','openbar@neuromorph','meowterialyou@supsugam.github.com']" "favorite-apps=['org.elvora.Installer.desktop','org.gnome.Nautilus.desktop','firefox.desktop','org.gnome.Console.desktop','org.gnome.TextEditor.desktop','org.gnome.Calculator.desktop','org.gnome.Software.desktop']" "disable-user-extensions=false" "always-show-log-out=true" | sudo tee "$root/usr/share/glib-2.0/schemas/99_elvora.gschema.override"
printf '%s\n' '[org.gnome.mutter]' "experimental-features=['scale-monitor-framebuffer']" | sudo tee "$root/usr/share/glib-2.0/schemas/99_elvora_scaling.gschema.override"
sudo install -Dm644 image/ubuntu/99_elvora_blur.gschema.override "$root/usr/share/glib-2.0/schemas/99_elvora_blur.gschema.override"
sudo install -Dm644 image/ubuntu/shell-extensions.json "$root/usr/share/elvora/shell-extensions.json"
sudo install -Dm755 tests/shell-extension-gate.py "$root/usr/local/libexec/elvora/shell-extension-gate"
for schema in image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/schemas/*.gschema.xml; do
  sudo install -Dm644 "$schema" "$root/usr/share/glib-2.0/schemas/${schema##*/}"
done
for file in glass-style.js desktop-widgets.js widget-grid.mjs; do
  sudo install -Dm644 "image/ubuntu/extensions/elvora-panel-layout@nexora-tech26/$file" "$root/usr/share/gnome-shell/extensions/elvora-panel-layout@nexora-tech26/$file"
done
python3 build/elvora-sounds.py "$work/Elvora"
python3 tests/part144-gate.py "$work/Elvora"
sudo install -Dm644 "$work/Elvora/index.theme" "$root/usr/share/sounds/Elvora/index.theme"
sudo install -d "$root/usr/share/sounds/Elvora/stereo"
sudo install -m644 "$work/Elvora/stereo/"*.oga "$root/usr/share/sounds/Elvora/stereo/"
node build/elvora-waves.mjs "$work"
for design in waves lagoon; do
  for variant in dark light; do
    file="$design-$variant"
    rsvg-convert -o "$work/$file.png" "$work/$file.svg"
    sudo install -Dm644 "$work/$file.png" "$root/usr/share/backgrounds/elvora/$file.png"
  done
done
sudo install -Dm644 image/ubuntu/elvora-wallpapers.xml "$root/usr/share/gnome-background-properties/elvora.xml"
sudo chroot "$root" python3 - < tests/part143-images.py
sudo tee -a "$root/usr/share/glib-2.0/schemas/99_elvora.gschema.override" >/dev/null <<'WAVES'
[org.gnome.desktop.sound]
theme-name='Elvora'
[org.gnome.desktop.background]
picture-uri='file:///usr/share/backgrounds/elvora/waves-light.png'
picture-uri-dark='file:///usr/share/backgrounds/elvora/waves-dark.png'
picture-options='zoom'
WAVES
sudo chroot "$root" glib-compile-schemas --strict /usr/share/glib-2.0/schemas
bash build/install-gdm-theme.sh "$root" "$out"
sudo chroot "$root" env GSETTINGS_BACKEND=memory python3 /usr/local/libexec/elvora/shell-extension-gate | tee "$out/shell-extension-gate.txt"
sudo install -Dm755 image/ubuntu/elvora-diagnostics "$root/usr/local/bin/elvora-diagnostics"
sudo chroot "$root" env GSETTINGS_BACKEND=memory /usr/local/bin/elvora-diagnostics --installed-only --strict --json | tee "$out/desktop-diagnostics.json"
sudo chroot "$root" env GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.interface icon-theme | grep -Fx "'Elvora'"
sudo chroot "$root" env GSETTINGS_BACKEND=memory gsettings get org.gnome.shell enabled-extensions | grep -F 'elvora-launcher@nexora-tech26'
sudo chroot "$root" test -x /usr/bin/Xwayland
sudo chroot "$root" dpkg-query -W xwayland gnome-shell
sudo test -d "$root/usr/share/wayland-sessions"
sudo find "$root/usr/share/wayland-sessions" -name '*.desktop' -print | grep -q .
sudo chroot "$root" systemctl is-enabled gdm3
sudo chroot "$root" dpkg-query -W gdm3 gnome-session
sudo mkdir -p "$root/etc/xdg"
printf '%s\n' '[Default Applications]' 'x-scheme-handler/http=firefox.desktop;' 'x-scheme-handler/https=firefox.desktop;' 'text/html=firefox.desktop;' | sudo tee "$root/etc/xdg/mimeapps.list"
sudo chroot "$root" dpkg-query -W -f='${binary:Package}\n' | grep -Ex 'code|code-insiders|virtualbox|gnome-builder|gnome-boxes|kdeconnect' > "$work/unwanted-packages" || true
test ! -s "$work/unwanted-packages"
sudo install -Dm755 image/ubuntu/display-inventory "$root/usr/local/libexec/elvora/display-inventory"
sudo chroot "$root" python3 -m py_compile /usr/local/libexec/elvora/display-inventory
sudo install -Dm755 image/ubuntu/desktop-gate.sh "$root/usr/local/libexec/elvora/desktop-gate"
sudo chroot "$root" /usr/local/libexec/elvora/desktop-gate 2>&1 | tee "$out/desktop-gate.txt"
python3 build/generate-design-tokens.py "$work/design"
sudo mkdir -p "$root/usr/share/elvora/design" "$root/etc/skel/.config/gtk-4.0"
sudo cp "$work/design/"* "$root/usr/share/elvora/design/"
sudo install -Dm644 ui/toolkit/elvora_ui.py "$root/usr/lib/python3/dist-packages/elvora_ui.py"
sudo chroot "$root" python3 -m py_compile /usr/lib/python3/dist-packages/elvora_ui.py
sudo chroot "$root" python3 -c 'import elvora_ui; assert issubclass(elvora_ui.InsetSidebar, elvora_ui.Gtk.Box); assert issubclass(elvora_ui.IntegratedHeader, elvora_ui.Gtk.Box); assert issubclass(elvora_ui.InsetContent, elvora_ui.Gtk.Box); assert issubclass(elvora_ui.InsetFrame, elvora_ui.Gtk.Box); assert issubclass(elvora_ui.InsetWindow, elvora_ui.Adw.ApplicationWindow)'
sudo install -Dm644 ui/toolkit/elvora_geometry.py "$root/usr/lib/python3/dist-packages/elvora_geometry.py"
sudo chroot "$root" python3 -c 'from elvora_geometry import gsk_path; assert gsk_path(100,80,22) is not None; assert gsk_path(12,8,22) is not None'
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends xvfb xauth
sudo install -Dm755 tests/global-menu-daemon-gate.sh "$root/tmp/elvora-global-menu-daemon-gate.sh"
sudo chroot "$root" timeout 45 dbus-run-session -- xvfb-run -a bash /tmp/elvora-global-menu-daemon-gate.sh | tee "$out/global-menu-daemon-gate.txt"
sudo rm "$root/tmp/elvora-global-menu-daemon-gate.sh"
sudo install -Dm644 tests/files-runtime.py "$root/tmp/files-runtime.py"
sudo install -d -o 65534 -g 65534 -m700 "$root/tmp/files-session"
sudo chroot "$root" timeout 90 runuser -u nobody -- env HOME=/tmp/files-session XDG_RUNTIME_DIR=/tmp/files-session GDK_BACKEND=x11 GSK_RENDERER=cairo GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/bin/python3 /tmp/files-runtime.py | tee "$out/files-runtime.txt"
grep -Fx ELVORA_FILES_RUNTIME_OK "$out/files-runtime.txt"
sudo rm -r "$root/tmp/files-runtime.py" "$root/tmp/files-session"
# Elvora DE is opt-in until it can host desktop applications.
sudo install -Dm755 "$work/de/elvora-de" "$root/usr/local/bin/elvora-de"
sudo install -Dm644 tests/part152-gate.py "$root/usr/local/share/elvora/de/probe.py"
sudo timeout 20s chroot "$root" python3 /usr/local/share/elvora/de/probe.py /usr/local/bin/elvora-de | tee "$out/de-foundation.txt"
grep -Fx ELVORA_DE_FOUNDATION_OK "$out/de-foundation.txt"
sudo install -Dm755 tests/toolkit-gate.py "$root/tmp/elvora-toolkit-gate.py"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory xvfb-run -a python3 /tmp/elvora-toolkit-gate.py 2>&1 | tee "$out/toolkit-gate.txt"
sudo rm "$root/tmp/elvora-toolkit-gate.py"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/bin/python3 -m elvora_material.gtk4_theme
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-appearance --self-test 2>&1 | tee "$out/appearance-gate.txt"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-utilities --self-test | tee "$out/utilities-gate.txt"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-manager --self-test | tee "$out/manager-gate.txt"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-boot-creator --self-test | tee "$out/boot-creator-gate.txt"
grep -Fx ELVORA_MANAGER_OK "$out/manager-gate.txt"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-installer --self-test | tee "$out/installer-gui-gate.txt"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-welcome --self-test | tee "$out/oobe-gui-gate.txt"
sudo chroot "$root" env GDK_BACKEND=x11 GTK_A11Y=none GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/bin/elvora-live-welcome --self-test | tee "$out/live-welcome-gate.txt"
grep -Fx ELVORA_OOBE_GUI_OK "$out/oobe-gui-gate.txt"
sudo chroot "$root" timeout 60 env GDK_BACKEND=x11 GSK_RENDERER=cairo GTK_A11Y=test GSETTINGS_BACKEND=memory dbus-run-session -- xvfb-run -a /usr/local/libexec/elvora/material-expressive/elvora-components --self-test 2>&1 | tee "$out/component-gallery-gate.txt"
grep -Fx ELVORA_COMPONENT_GALLERY_GUI_OK "$out/component-gallery-gate.txt"
sudo chroot "$root" apt-get purge -y xvfb xauth
bash build/install-encryption.sh "$root" "$out"
bash build/install-plymouth.sh "$root" "$out"
bash build/trim-iso.sh "$root" "$out" "$arch"
sudo chroot "$root" python3 - "$arch" < tests/part141-apps.py | tee "$out/native-apps.txt"
sudo chroot "$root" apt-get clean
sudo rm -rf "$root/var/lib/apt/lists/"*
sudo umount -R "$root/dev"
sudo umount "$root/proc" "$root/sys"
mkdir -p "$work/iso/casper" "$work/iso/boot/grub"
kernel="$(find "$root/boot" -name 'vmlinuz-*' | sort -V | tail -1)"
test -n "$kernel"
sudo cp "$kernel" "$work/iso/casper/vmlinuz"
sudo cp "$root/boot/initrd.img-${kernel##*vmlinuz-}" "$work/iso/casper/initrd"
# The installed VM engine regenerates initramfs after extraction; avoid embedding
# a second live initramfs in the SquashFS (the ISO and both signed UKIs keep it).
sudo rm -f "$root/boot/initrd.img-${kernel##*vmlinuz-}"
compress_args=(-comp xz -b 1M)
if [[ "$arch" == amd64 ]]; then compress_args+=(-Xbcj x86); fi
sudo mksquashfs "$root" "$work/iso/casper/filesystem.squashfs" "${compress_args[@]}" -noappend
sudo bash build/make-hybrid-iso.sh "$root" "$work/iso" "$work" "$out/ElvoraOS-Part${part}-${suffix}.iso" "$arch"
sudo chown -R "$(id -u):$(id -g)" "$out"
(cd "$out"; sha256sum "ElvoraOS-Part${part}-${suffix}.iso" > ISO-SHA256SUMS)
stat -c '%s' "$out/ElvoraOS-Part${part}-${suffix}.iso" > "$out/iso-size-bytes.txt"

printf "%s\n" "$arch" > "$out/architecture.txt"
