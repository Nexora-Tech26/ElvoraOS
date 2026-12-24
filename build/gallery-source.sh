#!/bin/bash
# Runs inside the disposable native source builder from install-files.sh.
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2"
apt-get build-dep -y --no-install-recommends loupe
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
cd /home/builder
apt-get source loupe
cd loupe-*/
version=$(dpkg-parsechangelog -SVersion)
case "${version#*:}" in 50.*) ;; *) echo "Unsupported Gallery $version" >&2; exit 1;; esac
cp -r src/widgets ../original-gallery
patch --batch --forward --fuzz=0 -p1 < /tmp/gallery.patch
python3 /tmp/check-gallery.py ../original-gallery src/widgets

{
  echo "loupe (${version}+elvora135) resolute; urgency=medium"
  echo
  echo '  * Elvora Gallery layout and expressive controls.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf ../gallery-elvora-source.tar.gz .
dpkg-buildpackage -us -uc -b -j2
BUILD
