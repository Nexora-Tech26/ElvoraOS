#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$root/image/fedora-base.env"
[[ "$FEDORA_RELEASE" == 44 && "$FEDORA_VARIANT" == silverblue ]]
[[ "$TARGET_ARCHES" == 'x86_64 aarch64' ]]
[[ "$FEDORA_REPOS" == 'fedora updates' ]]
if [[ "${1:-}" == --online ]]; then
  command -v dnf5 >/dev/null
  for arch in $TARGET_ARCHES; do
    for pkg in gnome-shell mutter kernel systemd NetworkManager rpm-ostree; do
      result="$(dnf5 --releasever="$FEDORA_RELEASE" --forcearch="$arch" --disable-repo='*' --enable-repo=fedora --enable-repo=updates repoquery --available --arch="$arch,noarch" --queryformat='%{name}' "$pkg")"
      grep -Fxq "$pkg" <<< "$result"
    done
  done
fi
echo 'Fedora base configuration validated'
