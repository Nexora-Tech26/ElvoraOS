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
# Fedora 45's unified image-builder needs a distinct installer environment.
# Build the installer on Fedora 45 bootc and embed Elvora's container payload.
installer=localhost/elvora-installer:45
sudo podman build -t "$installer" -f - . <<'EOF'
FROM quay.io/fedora/fedora-bootc:45
RUN dnf -y install anaconda anaconda-install-img-deps anaconda-dracut \
    dracut-config-generic dracut-network net-tools grub2-efi-x64-cdboot \
    plymouth cockpit-ws cockpit-bridge anaconda-webui firefox gnome-kiosk \
    mesa-dri-drivers default-fonts-core-sans jq xorrisofs squashfs-tools \
    && dnf clean all
RUN mkdir -p /boot/efi && cp -ra /usr/lib/efi/*/*/EFI /boot/efi
RUN mkdir -p /usr/lib/image-builder/bootc && printf '%s\n' \
    'label: "Elvora-Installer"' \
    'grub2:' \
    '  timeout: 5' \
    '  entries:' \
    '    - name: "Install Elvora OS"' \
    '      linux: ${kernelpath} ${root} inst.webui console=tty0 console=ttyS0' \
    '      initrd: ${initrdpath}' \
    > /usr/lib/image-builder/bootc/iso.yaml
RUN mkdir -p /usr/share/anaconda && printf '%s\n' \
    'bootc --source-imgref containers-storage:localhost/elvora-foundation:dev --target-imgref localhost/elvora-foundation:dev' \
    > /usr/share/anaconda/interactive-defaults.ks
# Fedora bootc uses nss-altfiles for image-owned users; /etc/passwd is not an
# ordinary writable file in this base image. Only the ephemeral installer
# environment needs the install alias; never unlock the root password.
RUN printf '%s\n' 'install:x:0:0:root:/root:/usr/libexec/anaconda/run-anaconda' >> /usr/lib/passwd && \
    getent passwd install >/dev/null
RUN mv /usr/share/anaconda/list-harddrives-stub /usr/bin/list-harddrives && \
    if [ -d /etc/yum.repos.d ]; then mv /etc/yum.repos.d /etc/anaconda.repos.d; \
    elif [ -d /usr/share/dnf5/repos.d ]; then mv /usr/share/dnf5/repos.d /etc/anaconda.repos.d; fi && \
    ln -sfn /usr/lib/systemd/system/anaconda.target /etc/systemd/system/default.target && \
    rm -f /usr/lib/systemd/system-generators/systemd-gpt-auto-generator && \
    ln -sfn /usr/lib/systemd/system/anaconda-shell@.service /usr/lib/systemd/system/autovt@.service
RUN mkdir -p /usr/lib/systemd/logind.conf.d && printf '%s\n' '[Login]' 'ReserveVT=2' \
    > /usr/lib/systemd/logind.conf.d/anaconda-shell.conf
RUN kernel="$(find /usr/lib/modules -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -V | tail -n 1)" && \
    test -n "$kernel" && test -d "/usr/lib/modules/$kernel" && DRACUT_NO_XATTR=1 dracut --force --zstd --reproducible --no-hostonly \
    --add "anaconda" "/usr/lib/modules/$kernel/initramfs.img" "$kernel"
RUN mkdir -p /etc/systemd/user/pipewire.service.d /etc/systemd/user/pipewire.socket.d && \
    printf '%s\n' '[Unit]' 'ConditionUser=' > /etc/systemd/user/pipewire.service.d/allowroot.conf && \
    printf '%s\n' '[Unit]' 'ConditionUser=' > /etc/systemd/user/pipewire.socket.d/allowroot.conf
EOF
builder=localhost/elvora-iso-builder:45
sudo podman build -t "$builder" -f - . <<'EOF'
FROM quay.io/fedora/fedora:45
RUN dnf -y install image-builder osbuild osbuild-tools osbuild-depsolve-dnf podman && dnf clean all
ENTRYPOINT ["/usr/bin/image-builder"]
EOF
store="$(mktemp -d)"
trap 'sudo rm -rf "$store"' EXIT
if sudo podman run --rm --privileged --security-opt label=disable \
  -v /var/lib/containers/storage:/var/lib/containers/storage \
  -v "$PWD/foundation-output:/output" \
  -v "$store:/root/.cache/image-builder/store" \
  "$builder" build --bootc-ref "$installer" \
    --bootc-installer-payload-ref localhost/elvora-foundation:dev \
    --bootc-default-fs btrfs --output-dir /output/iso-build \
    --with-manifest --with-buildlog bootc-generic-iso \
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
