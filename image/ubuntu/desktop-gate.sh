#!/bin/bash
set -euo pipefail
export LC_ALL=C
for pkg in gnome-shell mutter gdm3 gnome-session xwayland nautilus gnome-control-center gnome-software gnome-calculator gnome-calendar gnome-clocks gnome-text-editor epiphany-browser libreoffice-writer libreoffice-calc libreoffice-impress; do
  test "$(dpkg-query -W -f='${db:Status-Status}' "$pkg")" = installed
  dpkg-query -W "$pkg"
done
test "$(GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.interface color-scheme)" = "'prefer-dark'"
test "$(GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.wm.preferences button-layout)" = "':minimize,close'"
GSETTINGS_BACKEND=memory gsettings get org.gnome.mutter experimental-features | grep -F scale-monitor-framebuffer
systemctl is-enabled gdm3
test -x /usr/bin/Xwayland
test -x /usr/local/libexec/elvora/display-inventory
for app in vm internet connect ai; do
  test ! -e "/usr/local/bin/elvora-$app"
  test ! -e "/usr/share/applications/elvora-$app.desktop"
done
echo 'DESKTOP_STATIC_GATE_OK (runtime desktop not tested)'
