#!/bin/bash
# Runs inside the disposable native source builder from install-files.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2"
apt-get build-dep -y --no-install-recommends gnome-clocks
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
cd /home/builder
apt-get source gnome-clocks
cd gnome-clocks-*/
version=$(dpkg-parsechangelog -SVersion)
case "${version#*:}" in 50.*) ;; *) echo "Unsupported Clocks $version" >&2; exit 1;; esac
cp -r data/ui ../original-clocks
patch --batch --forward --fuzz=0 -p1 < /tmp/clocks.patch
python3 /tmp/check-clocks.py ../original-clocks data/ui

{
  echo "gnome-clocks (${version}+elvora132) resolute; urgency=medium"
  echo
  echo '  * Elvora Clocks layout and expressive controls.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf ../clocks-elvora-source.tar.gz .
dpkg-buildpackage -us -uc -b -j2
BUILD
