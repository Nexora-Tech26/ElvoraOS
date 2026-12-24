#!/bin/bash
# Runs inside the disposable native source builder from install-files.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2"
apt-get build-dep -y --no-install-recommends gnome-control-center
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
cd /home/builder
apt-get source gnome-control-center
cd gnome-control-center-*/
version=$(dpkg-parsechangelog -SVersion)
case "${version#*:}" in 50.*) ;; *) echo "Unsupported Settings $version" >&2; exit 1;; esac
cp shell/cc-window.blp ../original.blp
mkdir -p ../before-settings/panels
cp -r panels/mouse panels/sound ../before-settings/panels/
patch --batch --forward --fuzz=0 -p1 < /tmp/settings.patch
python3 /tmp/check-settings.py ../original.blp shell/cc-window.blp
python3 /tmp/check-components.py ../before-settings .
{
  echo "gnome-control-center (${version}+elvora130) resolute; urgency=medium"
  echo
  echo '  * Elvora Settings adaptive panels, cards and tabs.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf ../settings-elvora-source.tar.gz .
dpkg-buildpackage -us -uc -b -j2
BUILD
