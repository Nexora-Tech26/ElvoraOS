#!/usr/bin/env bash
set -euo pipefail
root=${1:?target root}
work=${2:?temporary directory}
src="$PWD/image/ubuntu/material-expressive"
export QT_SELECT=qt5
for major in 5 6; do
  (
    qmake=qmake
    if [[ $major == 6 ]]; then qmake=qmake6; fi
    dir="$work/qt$major"
    mkdir -p "$dir/test"
    cd "$dir"
    "$qmake" "$src/qt/style.pro"
    make -j2
    (cd test && "$qmake" "$src/qt/smoke.pro" && make -j2)
    export XDG_STATE_HOME="$dir/state"
    data="$XDG_STATE_HOME/elvora/material-expressive"
    mkdir -p "$data"
    PYTHONPATH="$src" python3 - "$data" <<'PY'
import json, sys
from pathlib import Path
from palette import build_palette
for mode in ('dark', 'light'):
    result = build_palette(None, mode)
    Path(sys.argv[1], mode+'.json').write_text(json.dumps(result))
    Path(sys.argv[1], mode+'.color').write_text(result['active']['primary'])
PY
    cp "$data/dark.json" "$data/palette.json"
    QT_PLUGIN_PATH="$dir" QT_STYLE_OVERRIDE=Elvora QT_QPA_PLATFORM=offscreen \
      test/smoke "$(cat "$data/dark.color")" "$data/light.json" "$data/palette.json" "$(cat "$data/light.color")"
    plugins=$("$qmake" -query QT_INSTALL_PLUGINS)
    sudo install -Dm644 styles/libelvora.so "$root$plugins/styles/libelvora.so"
    echo "ELVORA_QT${major}_STYLE_OK"
  )
done
sudo install -Dm644 "$work/qt5/state/elvora/material-expressive/dark.json" "$root/usr/share/elvora/material-expressive/qt-default.json"
printf '%s\n' 'QT_STYLE_OVERRIDE=${QT_STYLE_OVERRIDE:-Elvora}' > "$work/60-elvora-qt.conf"
sudo install -Dm644 "$work/60-elvora-qt.conf" "$root/usr/lib/environment.d/60-elvora-qt.conf"
