#!/usr/bin/env bash
# Private D-Bus session; checks both daemon service names, then shuts it down.
set -euo pipefail
export XDG_SESSION_TYPE=wayland GDK_BACKEND=x11
export XDG_RUNTIME_DIR="$(mktemp -d)"
global-menu &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -rf "$XDG_RUNTIME_DIR"' EXIT
gdbus wait --session --timeout=15 space.unmade.GlobalMenu
gdbus wait --session --timeout=15 com.canonical.AppMenu.Registrar
kill -0 "$pid"
introspection=$(gdbus introspect --session --dest space.unmade.GlobalMenu --object-path /space/unmade/GlobalMenu)
grep -q 'RequestMenuTree' <<< "$introspection"
echo ELVORA_GLOBAL_MENU_DAEMON_OK
