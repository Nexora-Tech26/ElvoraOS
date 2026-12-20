#!/usr/bin/env bash
# Install an unmodified Mozilla DEB, not Ubuntu's transitional Snap package.
set -euo pipefail
[[ $# == 1 ]] || { echo "Usage: $0 ROOT" >&2; exit 2; }
root=$1
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
chmod 700 "$tmp"
curl --fail --silent --show-error --location --retry 3 --proto '=https' \
  https://packages.mozilla.org/apt/repo-signing-key.gpg -o "$tmp/key.asc"
# Require exactly the expected primary key, not an arbitrary extra trusted key.
fingerprints=$(gpg --homedir "$tmp" --batch --with-colons --show-keys "$tmp/key.asc" |
  awk -F: '$1=="pub"{next_is_primary=1; next} $1=="fpr" && next_is_primary {print $10; next_is_primary=0}')
[[ "$fingerprints" == "35BAA0B33E9EB396F59CA838C0BA5CE6DC6315A3" ]]
sudo install -Dm644 "$tmp/key.asc" "$root/etc/apt/keyrings/packages.mozilla.org.asc"
sudo mkdir -p "$root/etc/apt/sources.list.d" "$root/etc/apt/preferences.d"
sudo tee "$root/etc/apt/sources.list.d/mozilla.sources" >/dev/null <<'EOF'
Types: deb
URIs: https://packages.mozilla.org/apt
Suites: mozilla
Components: main
Signed-By: /etc/apt/keyrings/packages.mozilla.org.asc
EOF
sudo tee "$root/etc/apt/preferences.d/mozilla" >/dev/null <<'EOF'
Package: firefox
Pin: origin packages.mozilla.org
Pin-Priority: 1000

Package: firefox
Pin: release o=Ubuntu
Pin-Priority: -1
EOF
sudo chroot "$root" apt-get update
sudo chroot "$root" env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends firefox
sudo chroot "$root" test -x /usr/bin/firefox
sudo chroot "$root" test -s /usr/share/applications/firefox.desktop
