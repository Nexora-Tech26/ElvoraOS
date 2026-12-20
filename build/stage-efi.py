#!/usr/bin/env python3
"""Stage a removable-media systemd-boot ESP without touching host firmware."""
import argparse
import shutil
import struct
from pathlib import Path

PLATFORMS = {
    "amd64": ("systemd-bootx64.efi", "BOOTX64.EFI", 0x8664),
    "arm64": ("systemd-bootaa64.efi", "BOOTAA64.EFI", 0xAA64),
}
BASE_OPTIONS = "boot=casper console=ttyS0 console=tty0"
DEFAULT_OPTIONS = BASE_OPTIONS + " quiet splash ---"
SAFE_OPTIONS = BASE_OPTIONS + " nomodeset plymouth.enable=0 ---"


def pe_machine(path):
    with path.open("rb") as stream:
        header = stream.read(64)
        if len(header) != 64 or header[:2] != b"MZ":
            raise ValueError(f"{path}: missing DOS/PE header")
        stream.seek(struct.unpack_from("<I", header, 60)[0])
        signature = stream.read(6)
    if len(signature) != 6 or signature[:4] != b"PE\0\0":
        raise ValueError(f"{path}: invalid PE signature")
    return struct.unpack_from("<H", signature, 4)[0]


def stage(root, live, dest, arch):
    binary, fallback, machine = PLATFORMS[arch]
    source = root / "usr/lib/systemd/boot/efi" / binary
    kernel, initrd = live / "vmlinuz", live / "initrd"
    for path in (source, kernel, initrd):
        if not path.is_file() or path.stat().st_size == 0:
            raise ValueError(f"Missing or empty boot file: {path}")
    if pe_machine(source) != machine or pe_machine(kernel) != machine:
        raise ValueError("EFI binary or EFI-stub kernel architecture mismatch")
    dest.mkdir(parents=True, exist_ok=True)
    if any(dest.iterdir()):
        raise ValueError("ESP staging directory must be empty")
    for folder in ("EFI/BOOT", "loader/entries", "casper"):
        (dest / folder).mkdir(parents=True)
    shutil.copyfile(source, dest / "EFI/BOOT" / fallback)
    shutil.copyfile(kernel, dest / "casper/vmlinuz")
    shutil.copyfile(initrd, dest / "casper/initrd")
    (dest / "loader/loader.conf").write_text(
        "default elvora-live.conf\ntimeout 0\nconsole-mode keep\neditor no\nauto-entries no\nauto-firmware no\n")
    for name, title, options in (
        ("elvora-live", "Try Elvora OS", DEFAULT_OPTIONS),
        ("elvora-safe", "Try Elvora OS (safe graphics)", SAFE_OPTIONS),
    ):
        (dest / f"loader/entries/{name}.conf").write_text(
            f"title {title}\nlinux /casper/vmlinuz\ninitrd /casper/initrd\n"
            f"options {options}\n")
    return dest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arch", choices=PLATFORMS, required=True)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--live", type=Path, required=True)
    parser.add_argument("--dest", type=Path, required=True)
    args = parser.parse_args()
    stage(args.root, args.live, args.dest, args.arch)
