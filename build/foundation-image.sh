#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p foundation-output
base=quay.io/fedora/fedora-bootc:45
sudo podman pull "$base"
digest="$(sudo podman image inspect "$base" --format '{{.Digest}}')"
[[ "$digest" =~ ^sha256:[a-f0-9]{64}$ ]]
printf '%s@%s\n' "$base" "$digest" > foundation-output/base-image.txt
sudo podman build --build-arg "BASE_IMAGE=$base@$digest" -f image/foundation/Containerfile -t localhost/elvora-foundation:dev .
sudo podman run --rm --entrypoint /usr/bin/bootc localhost/elvora-foundation:dev container lint
sudo podman run --rm --privileged --security-opt label=disable -v /var/lib/containers/storage:/var/lib/containers/storage -v "$PWD/foundation-output:/output" quay.io/centos-bootc/bootc-image-builder:latest --type qcow2 --rootfs btrfs localhost/elvora-foundation:dev
sudo chown -R "$(id -u):$(id -g)" foundation-output
disk="$(find foundation-output -name '*.qcow2' -print -quit)"
test -n "$disk"
sha256sum "$disk" > foundation-output/SHA256SUMS
# Generate an Anaconda bootable installer, not a live GNOME session.
# Use a clean, per-attempt osbuild store; a corrupted content-addressed RPM
# should never be silently accepted or reused from a previous failed attempt.
# Retry only the ISO creation with an isolated store while keeping RPM
# signature verification enabled. Preserve diagnostics for failed attempts.
builder=quay.io/centos-bootc/bootc-image-builder:latest
for attempt in 1 2; do
  store="foundation-output/osbuild-store-attempt-${attempt}"
  mkdir -p "$store"
  if sudo podman run --rm --privileged --security-opt label=disable \
    -v /var/lib/containers/storage:/var/lib/containers/storage \
    -v "$PWD/foundation-output:/output" \
    -v "$PWD/$store:/store" \
    "$builder" --type anaconda-iso --rootfs btrfs localhost/elvora-foundation:dev \
    2>&1 | tee "foundation-output/iso-build-attempt-${attempt}.log"; then
    break
  fi
  if [[ "$attempt" -eq 2 ]]; then
    printf 'Anaconda ISO failed on both isolated attempts. See iso-build-attempt-*.log.\n' >&2
    exit 1
  fi
  printf 'ISO build attempt %s failed; retrying with a fresh osbuild store.\n' "$attempt" >&2
done
sudo chown -R "$(id -u):$(id -g)" foundation-output
iso="$(find foundation-output -name '*.iso' -print -quit)"
test -s "$iso"
part="${ELVORA_PART:-21}"
[[ "$part" =~ ^[0-9]+$ ]]
mv "$iso" "foundation-output/ElvoraOS-Part${part}-AMD64.iso"
(cd foundation-output && sha256sum "ElvoraOS-Part${part}-AMD64.iso" > ISO-SHA256SUMS)
