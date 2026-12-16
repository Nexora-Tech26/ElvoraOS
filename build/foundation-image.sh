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
# Use an isolated osbuild store; do not reuse previously cached RPM blobs.
# Keep RPM signature checks enabled and store a diagnostic log.
builder=localhost/elvora-iso-builder:45
# Fedora 45 distributes the unified image-builder CLI, not bootc-image-builder.
# Use Fedora 45's RPM 6-compatible osbuild environment for installer RPM stages.
sudo podman build -t "$builder" -f - . <<'EOF'
FROM quay.io/fedora/fedora:45
RUN dnf -y install image-builder osbuild osbuild-tools osbuild-depsolve-dnf podman && dnf clean all
ENTRYPOINT ["/usr/bin/image-builder"]
EOF
store="$(mktemp -d)"
trap 'sudo rm -rf "$store"' EXIT
# The unified builder uses its cache under /root/.cache/image-builder/store.
if sudo podman run --rm --privileged --security-opt label=disable \
  -v /var/lib/containers/storage:/var/lib/containers/storage \
  -v "$PWD/foundation-output:/output" \
  -v "$store:/root/.cache/image-builder/store" \
  "$builder" build --bootc-ref localhost/elvora-foundation:dev \
    --bootc-default-fs btrfs --output-dir /output/iso-build \
    --with-manifest --with-buildlog anaconda-iso \
  > foundation-output/iso-build.log 2>&1; then
  tail -n 40 foundation-output/iso-build.log
else
  tail -n 120 foundation-output/iso-build.log >&2
  exit 1
fi
sudo chown -R "$(id -u):$(id -g)" foundation-output
iso="$(find foundation-output -name '*.iso' -print -quit)"
test -s "$iso"
part="${ELVORA_PART:-21}"
[[ "$part" =~ ^[0-9]+$ ]]
mv "$iso" "foundation-output/ElvoraOS-Part${part}-AMD64.iso"
(cd foundation-output && sha256sum "ElvoraOS-Part${part}-AMD64.iso" > ISO-SHA256SUMS)
