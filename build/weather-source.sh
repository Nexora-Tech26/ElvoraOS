#!/bin/bash
# Runs inside the disposable native source builder from install-files.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2"
apt-get build-dep -y --no-install-recommends gnome-weather
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
cd /home/builder
apt-get source gnome-weather
cd gnome-weather-*/
version=$(dpkg-parsechangelog -SVersion)
case "${version#*:}" in 50.*) ;; *) echo "Unsupported Weather $version" >&2; exit 1;; esac
cp -r data ../original-weather
patch --batch --forward --fuzz=0 -p1 < /tmp/weather.patch
python3 /tmp/check-weather.py ../original-weather data

{
  echo "gnome-weather (${version}+elvora133) resolute; urgency=medium"
  echo
  echo '  * Elvora Weather hourly and daily forecast cards.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf ../weather-elvora-source.tar.gz .
dpkg-buildpackage -us -uc -b -j2
BUILD
