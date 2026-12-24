#!/bin/bash
# Runs inside the disposable native source builder from install-files.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2"
apt-get build-dep -y --no-install-recommends gnome-calculator
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
cd /home/builder
apt-get source gnome-calculator
cd gnome-calculator-*/
version=$(dpkg-parsechangelog -SVersion)
case "${version#*:}" in 50.*) ;; *) echo "Unsupported Calculator $version" >&2; exit 1;; esac
cp src/ui/buttons-basic.blp ../basic.blp
patch --batch --forward --fuzz=0 -p1 < /tmp/calculator.patch
python3 /tmp/check-calculator.py ../basic.blp src/ui

{
  echo "gnome-calculator (${version}+elvora131) resolute; urgency=medium"
  echo
  echo '  * Elvora Calculator layout and expressive controls.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf ../calculator-elvora-source.tar.gz .
dpkg-buildpackage -us -uc -b -j2
BUILD
