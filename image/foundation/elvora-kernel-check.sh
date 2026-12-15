#!/usr/bin/bash
set -euo pipefail
release="$(uname -r)"
test -d "/usr/lib/modules/$release"
if ! rpm -q --whatprovides "kernel-uname-r = $release"; then
  # Atomic images may retain kernel files without the virtual RPM provide.
  kernel="/usr/lib/modules/$release/vmlinuz"
  test -s "$kernel"
  rpm -qf "$kernel"
fi
for module in virtio_pci virtio_blk btrfs; do
  modprobe "$module"
done
printf 'ELVORA_KERNEL_OK arch=%s release=%s\n' "$(uname -m)" "$release"
