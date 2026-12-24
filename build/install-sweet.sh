#!/usr/bin/env bash
set -euo pipefail
root=$1
work=$2
fetch_theme() {
    local dir=$work/$1
    mkdir -p "$dir"
    curl -fsSL --retry 4 "https://codeload.github.com/$2/tar.gz/$3" -o "$dir.tar.gz"
    tar -xzf "$dir.tar.gz" --strip-components=1 -C "$dir"
    sudo install -Dm644 "$dir/LICENSE" "$root/usr/share/doc/elvora-$1/LICENSE"
}
fetch_theme solar musqz/beautysolar-icon-theme b0f93a933bf1fef9f244f84c1b5fc1d3181df5e4
fetch_theme sweet EliverLara/Sweet c405a6a73878ce3beb4323d26bc6fa674a485f36
icons=$root/usr/share/icons/BeautySolar
theme=$root/usr/share/themes/Sweet-Dark
sudo cp -a "$work/solar/BeautySolar" "$icons"
sudo sed -i 's/^Inherits=/Inherits=Hatter,/' "$icons/index.theme"
sudo mkdir -p "$theme"
sudo cp -a "$work/sweet/assets" "$work/sweet/gtk-3.0" "$theme/"
sudo cp "$theme/gtk-3.0/gtk-dark.css" "$theme/gtk-3.0/gtk.css"
sudo test -s "$theme/gtk-3.0/gtk.css"
sudo grep -q '^Name=BeautySolar' "$icons/index.theme"
