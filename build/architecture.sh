#!/usr/bin/env bash
# Shared build profile. Allow only native AMD64 or ARM64 builds.
case "${ELVORA_ARCH:-amd64}" in
  amd64)
    arch=amd64; suffix=AMD64; efi_arch=x64; fallback=BOOTX64.EFI
    host_machine=x86_64; mirror=http://archive.ubuntu.com/ubuntu; security=http://security.ubuntu.com/ubuntu
    ;;
  arm64)
    arch=arm64; suffix=ARM64; efi_arch=aa64; fallback=BOOTAA64.EFI
    host_machine=aarch64; mirror=http://ports.ubuntu.com/ubuntu-ports; security=$mirror
    ;;
  *) echo "Unsupported architecture: ${ELVORA_ARCH}" >&2; return 2 2>/dev/null || exit 2 ;;
esac
export ELVORA_ARCH="$arch"
