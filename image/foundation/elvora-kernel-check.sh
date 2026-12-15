#!/usr/bin/bash
set -euo pipefail
release="$(uname -r)"
test -d "/usr/lib/modules/$release"
rpm -q --whatprovides "kernel-uname-r = $release"
for module in virtio_pci virtio_blk btrfs; do
  modprobe "$module"
done
printf 'ELVORA_KERNEL_OK arch=%s release=%s\n' "$(uname -m)" "$release"
