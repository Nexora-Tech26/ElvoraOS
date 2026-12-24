#!/bin/bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2"
apt-get build-dep -y --no-install-recommends gnome-calendar gnome-contacts
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
for app in calendar contacts; do
  cd /home/builder
  apt-get source "gnome-$app"
  cd gnome-"$app"-*/
  version=$(dpkg-parsechangelog -SVersion)
  case "$app-${version#*:}" in calendar-50.*|contacts-49.*|contacts-50.*) ;; *) echo "Unsupported $app $version" >&2; exit 1;; esac
  case "$app" in
    calendar) ui=src/gui/gcal-window.blp;;
    contacts) ui=data/ui/contacts-main-window.blp;;
  esac
  cp "$ui" ../before-"$app".blp
  patch --batch --forward --fuzz=0 -p1 < "/tmp/$app.patch"
  python3 /tmp/check-134.py "$app" "../before-$app.blp" "$ui"
  {
    echo "gnome-$app (${version}+elvora134) resolute; urgency=medium"
    echo
    echo "  * Elvora $app layout and expressive controls."
    echo
    echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
    echo
    cat debian/changelog
  } > debian/changelog.new
  mv debian/changelog.new debian/changelog
  tar -czf "../$app-elvora-source.tar.gz" .
  dpkg-buildpackage -us -uc -b -j2
done
BUILD
