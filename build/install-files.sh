#!/usr/bin/env bash
# Native Ubuntu source rebuild. Run in a private mount namespace.
set -euo pipefail
base=$1
stage=$2
out=$3
mkdir -p "$stage"
cp -a "$base/." "$stage/"
mount --rbind /dev "$stage/dev"
mount -t proc proc "$stage/proc"
mount -t sysfs sys "$stage/sys"
sed -n 's/^deb /deb-src /p' "$stage/etc/apt/sources.list" > "$stage/etc/apt/sources.list.d/files.list"
install -Dm644 patches/files/50-navigation.patch "$stage/tmp/navigation.patch"
install -Dm644 tests/part127-gate.py "$stage/tmp/check-files.py"
chroot "$stage" env DEBIAN_FRONTEND=noninteractive DEB_BUILD_OPTIONS="nocheck parallel=2" bash -eus <<'CHROOT'
set -o pipefail
apt-get update
apt-get install -y --no-install-recommends build-essential fakeroot dpkg-dev patch
apt-get build-dep -y --no-install-recommends nautilus
useradd -m builder
runuser -u builder -- bash -eus <<'BUILD'
set -o pipefail
cd /home/builder
apt-get source nautilus
cd nautilus-*/
version=$(dpkg-parsechangelog -SVersion)
case "${version#*:}" in 50.*) ;; *) echo "Unsupported Nautilus $version" >&2; exit 1;; esac
cp -r src/resources ../before-files
patch --batch --forward --fuzz=0 -p1 < /tmp/navigation.patch
python3 /tmp/check-files.py ../before-files src/resources
grep -Fq 'elvora_navigation' src/resources/ui/nautilus-toolbar.blp
grep -Fq 'action-name: "slot.up"' src/resources/ui/nautilus-window.blp
for action in up reload; do
  grep -Fq ".name = \"$action\"" src/nautilus-window-slot.c
done
{
  echo "nautilus (${version}+elvora127) resolute; urgency=medium"
  echo
  echo '  * Elvora Files: adaptive navigation, connected controls and tabs.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf ../nautilus-elvora-source.tar.gz .
dpkg-buildpackage -us -uc -b -j2
BUILD
CHROOT
mkdir -p "$base/tmp/elvora-files"
cd "$stage/home/builder"
cp nautilus-elvora-source.tar.gz "$out/../nautilus-elvora-source.tar.gz"
for deb in *.deb; do
  case "$(dpkg-deb -f "$deb" Package)" in
    nautilus|nautilus-data|libnautilus-extension[0-9]*|gir1.2-nautilus-*)
      cp "$deb" "$base/tmp/elvora-files/";;
  esac
done
test -f "$base"/tmp/elvora-files/nautilus_*.deb

# Reuse the isolated Ubuntu root, keeping development packages out of the ISO.
cd - >/dev/null
install -m644 build/settings-source.sh "$stage/tmp/settings-source.sh"
install -m644 patches/settings/50-navigation.patch "$stage/tmp/settings.patch"
install -m644 tests/part128-gate.py "$stage/tmp/check-settings.py"
install -m644 tests/part129-gate.py "$stage/tmp/check-components.py"
chroot "$stage" bash /tmp/settings-source.sh
cp "$stage/home/builder/settings-elvora-source.tar.gz" "$out/../"
mkdir -p "$base/tmp/elvora-settings"
for deb in "$stage"/home/builder/gnome-control-center*.deb; do
  case "$(dpkg-deb -f "$deb" Package)" in
    gnome-control-center|gnome-control-center-data|gnome-control-center-faces)
      cp "$deb" "$base/tmp/elvora-settings/";;
  esac
done
test -f "$base"/tmp/elvora-settings/gnome-control-center_*.deb

install -m644 build/calculator-source.sh "$stage/tmp/calculator-source.sh"
install -m644 patches/calculator/50-layout.patch "$stage/tmp/calculator.patch"
install -m644 tests/part131-gate.py "$stage/tmp/check-calculator.py"
chroot "$stage" bash /tmp/calculator-source.sh
cp "$stage/home/builder/calculator-elvora-source.tar.gz" "$out/../"
mkdir -p "$base/tmp/elvora-calculator"
cp "$stage"/home/builder/gnome-calculator_*.deb "$base/tmp/elvora-calculator/"

install -m644 build/clocks-source.sh "$stage/tmp/clocks-source.sh"
install -m644 patches/clocks/50-controls.patch "$stage/tmp/clocks.patch"
install -m644 tests/part132-gate.py "$stage/tmp/check-clocks.py"
chroot "$stage" bash /tmp/clocks-source.sh
cp "$stage/home/builder/clocks-elvora-source.tar.gz" "$out/../"
mkdir -p "$base/tmp/elvora-clocks"
cp "$stage"/home/builder/gnome-clocks_*.deb "$base/tmp/elvora-clocks/"

install -m644 build/weather-source.sh "$stage/tmp/weather-source.sh"
install -m644 patches/weather/50-forecast.patch "$stage/tmp/weather.patch"
install -m644 tests/part133-gate.py "$stage/tmp/check-weather.py"
chroot "$stage" bash /tmp/weather-source.sh
cp "$stage/home/builder/weather-elvora-source.tar.gz" "$out/../"
mkdir -p "$base/tmp/elvora-weather"
cp "$stage"/home/builder/gnome-weather_*.deb "$base/tmp/elvora-weather/"

install -m644 build/calendar-contacts-source.sh "$stage/tmp/calendar-contacts-source.sh"
install -m644 tests/part134-gate.py "$stage/tmp/check-134.py"
for app in calendar contacts; do
  install -m644 "patches/$app/50-layout.patch" "$stage/tmp/$app.patch"
done
chroot "$stage" bash /tmp/calendar-contacts-source.sh
mkdir -p "$base/tmp/elvora-134"
for app in calendar contacts; do
  cp "$stage/home/builder/$app-elvora-source.tar.gz" "$out/../"
  cp "$stage/home/builder/gnome-${app}_"*.deb "$base/tmp/elvora-134/"
done

install -m644 build/gallery-source.sh "$stage/tmp/gallery-source.sh"
install -m644 patches/gallery/50-controls.patch "$stage/tmp/gallery.patch"
install -m644 tests/part135-gate.py "$stage/tmp/check-gallery.py"
chroot "$stage" bash /tmp/gallery-source.sh
cp "$stage/home/builder/gallery-elvora-source.tar.gz" "$out/../"
mkdir -p "$base/tmp/elvora-gallery"
cp "$stage"/home/builder/loupe_*.deb "$base/tmp/elvora-gallery/"

# Part 137: keep build dependencies inside the source builder.
install -m644 build/utility-layout.py tests/part138-gate.py build/editor-controls.py tests/part137-gate.py "$stage/tmp/"
mkdir -p "$base/tmp/elvora-137"
for app in gnome-text-editor gnome-console gnome-system-monitor gnome-disk-utility gnome-characters gnome-maps; do
  chroot "$stage" env DEBIAN_FRONTEND=noninteractive apt-get build-dep -y --no-install-recommends "$app"
  chroot "$stage" runuser -u builder -- env DEB_BUILD_OPTIONS="nocheck parallel=2" bash -eus -- "$app" <<'BUILD'
set -o pipefail
app=$1
cd /home/builder
mkdir "src-$app"
cd "src-$app"
apt-get source "$app"
cd "$app"-*/
revision=137
case "$app" in
  gnome-system-monitor|gnome-disk-utility|gnome-characters|gnome-maps)
    revision=138
    python3 /tmp/utility-layout.py "$app"
    python3 /tmp/part138-gate.py "$app"
    ;;
  gnome-console) ui=src/kgx-window.ui; kind=console ;;
  gnome-text-editor) ui=src/editor-window.ui; kind=editor ;;
esac
if [[ $revision == 137 ]]; then
  cp "$ui" ../original.ui
  python3 /tmp/editor-controls.py "$ui"
  python3 /tmp/part137-gate.py ../original.ui "$ui" "$kind"
fi
version=$(dpkg-parsechangelog -SVersion)
{
  echo "$app (${version}+elvora$revision) resolute; urgency=medium"
  echo
  echo '  * Integrate Elvora Material header and tab controls.'
  echo
  echo " -- ElvoraOS <build@elvora.invalid>  $(date -R)"
  echo
  cat debian/changelog
} > debian/changelog.new
mv debian/changelog.new debian/changelog
tar -czf "../$app-elvora-source.tar.gz" .
dpkg-buildpackage -us -uc -b -j2
BUILD
  cp "$stage/home/builder/src-$app/$app-elvora-source.tar.gz" "$out/../"
  cp "$stage/home/builder/src-$app/${app}_"*.deb "$base/tmp/elvora-137/"
done
