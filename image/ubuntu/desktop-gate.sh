#!/bin/bash
set -euo pipefail
export LC_ALL=C
die() { echo "DESKTOP_GATE_FAIL: $*" >&2; exit 1; }
for pkg in gnome-shell mutter gdm3 gnome-session xwayland nautilus gnome-control-center gnome-software gnome-calculator gnome-calendar gnome-clocks gnome-text-editor firefox; do
  status="$(dpkg-query -W -f='${db:Status-Status}' "$pkg" 2>/dev/null || true)"
  if [[ "$status" != installed ]]; then
    # Mutter is a source package on Ubuntu; the runtime binaries are libmutter-*.
    if [[ "$pkg" == mutter ]] && dpkg-query -W -f='${db:Status-Status}\n' 'libmutter-*' 2>/dev/null | grep -qx installed; then
      echo "OK: Mutter libraries installed"
      continue
    fi
    die "Missing or unconfigured package $pkg (status: ${status:-unavailable})"
  fi
  echo "OK: $pkg"
done
test "$(GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.interface color-scheme)" = "'prefer-dark'" || die "Dark mode schema default"
test "$(GSETTINGS_BACKEND=memory gsettings get org.gnome.desktop.wm.preferences button-layout)" = "':minimize,close'" || die "Window button schema default"
GSETTINGS_BACKEND=memory gsettings get org.gnome.mutter experimental-features | grep -F scale-monitor-framebuffer >/dev/null || die "Mutter scaling schema default"
systemctl is-enabled gdm3 || die "GDM not enabled"
test -x /usr/bin/Xwayland || die "XWayland unavailable"
test -x /usr/local/libexec/elvora/display-inventory || die "Display inventory absent"
for app in vm internet connect ai; do
  test ! -e "/usr/local/bin/elvora-$app" || die "Unexpected custom app elvora-$app"
  test ! -e "/usr/share/applications/elvora-$app.desktop" || die "Unexpected custom desktop app elvora-$app"
done
test -x /usr/bin/firefox || die "Firefox executable absent"
test -f /usr/share/applications/firefox.desktop || die "Firefox launcher absent"
grep -Fx 'x-scheme-handler/https=firefox.desktop;' /etc/xdg/mimeapps.list || die "Firefox MIME default"
dpkg-query -W -f='${Version}' firefox | grep -qv 'snap' || die "Unexpected Firefox Snap transition package"
test -x /usr/local/bin/elvora-install-office || die "Optional office installer absent"
echo 'DESKTOP_STATIC_GATE_OK (runtime desktop not tested)'
