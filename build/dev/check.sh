#!/usr/bin/env bash
set -euo pipefail
for tool in gcc clang rustc cargo python3 meson ninja gjs git pkg-config rpmbuild; do
  command -v "$tool"
done
pkg-config --exists gtk4 libadwaita-1 gjs-1.0
python3 -m unittest discover -s tests -p test_license_register.py
bash build/validate-fedora-base.sh
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
printf 'int main(void){return 0;}\n' > "$tmp/main.c"
gcc "$tmp/main.c" -o "$tmp/c-test"
"$tmp/c-test"
printf 'fn main() {}\n' > "$tmp/main.rs"
rustc "$tmp/main.rs" -o "$tmp/rust-test"
"$tmp/rust-test"
gjs -c 'imports.gi.versions.Gtk = "4.0"; const Gtk = imports.gi.Gtk; print(Gtk.get_major_version());'
