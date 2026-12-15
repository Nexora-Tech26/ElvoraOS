#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
top="$(mktemp -d)"
trap 'rm -rf "$top"' EXIT
mkdir -p "$top"/{BUILD,BUILDROOT,RPMS,SOURCES,SPECS,SRPMS}
mkdir "$top/elvora-foundation-0.1.0"
cp image/fedora-base.env "$top/elvora-foundation-0.1.0/"
tar -C "$top" -czf "$top/SOURCES/elvora-foundation-0.1.0.tar.gz" elvora-foundation-0.1.0
rpmbuild --define "_topdir $top" -ba packages/elvora-foundation.spec
rpmfile="$(find "$top/RPMS" -name '*.rpm' -print -quit)"
test -n "$rpmfile"
rpm -qp "$rpmfile"
rpm -qpl "$rpmfile" | grep -Fx /usr/share/elvora/fedora-base.env
rpm -Uvh "$rpmfile"
cmp image/fedora-base.env /usr/share/elvora/fedora-base.env
rpm -e elvora-foundation
