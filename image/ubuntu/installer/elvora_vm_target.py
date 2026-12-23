"""Fail-closed authorization for a new, empty virtio disk in a live VM."""
import os
import re
import stat
import subprocess
from pathlib import Path
import elvora_installer_model as model

SOURCE = Path("/cdrom/casper/filesystem.squashfs")

def command(*args):
    return subprocess.check_output(args, text=True, timeout=8).strip()

def live_allowed():
    try:
        if not Path("/sys/firmware/efi").is_dir():
            return False
        if command("systemd-detect-virt", "--vm") not in {"kvm", "qemu"}:
            return False
        if "boot=casper" not in Path("/proc/cmdline").read_text().split():
            return False
        if not SOURCE.is_file() or SOURCE.is_symlink():
            return False
        fstype, opts = command("findmnt", "-n", "-o", "FSTYPE,OPTIONS", "--target", str(SOURCE)).split(maxsplit=1)
        if fstype != "iso9660" or "ro" not in opts.split(","):
            return False
        efivars = list(Path("/sys/firmware/efi/efivars").glob("SecureBoot-*"))
        return len(efivars) == 1 and efivars[0].read_bytes()[4:5] == b"\x00"
    except (OSError, ValueError, subprocess.SubprocessError):
        return False

def eligible(disk):
    return bool(disk and re.fullmatch(r"/dev/vd[a-z]+", disk["path"])
        and model.disk_block_reason(disk, "uefi") is None
        and not disk["partitions"] and disk["partition_table"] == "unknown")

def validate_target(target, expected_size):
    if not live_allowed() or os.geteuid() != 0:
        raise ValueError("Install only inside a UEFI QEMU/KVM live session with Secure Boot disabled")
    disks, error = model.read_disks()
    current = [disk for disk in disks if disk["path"] == target]
    if error or len(current) != 1 or not eligible(current[0]) or current[0]["size_bytes"] != expected_size:
        raise ValueError("Target is not the selected empty virtio disk")
    # The entire device must be blank: no signature, active holders, or mounted children.
    info = os.stat(target, follow_symlinks=False)
    if not stat.S_ISBLK(info.st_mode):
        raise ValueError("Target must be a whole block device")
    sysdev = Path("/sys/dev/block")/f"{os.major(info.st_rdev)}:{os.minor(info.st_rdev)}"
    if (sysdev/"partition").exists() or any((sysdev/"holders").iterdir()):
        raise ValueError("Target is not an unused whole disk")
    if command("blockdev", "--getss", target) != "512":
        raise ValueError("Only 512-byte logical sectors are supported")
    if command("wipefs", "--no-act", "--noheadings", "--output", "TYPE", target):
        raise ValueError("Existing disk signature")
    return f"{os.major(info.st_rdev)}:{os.minor(info.st_rdev)}"

if __name__ == "__main__":
    import sys
    try:
        print(validate_target(sys.argv[1], int(sys.argv[2])))
    except (ValueError, OSError, subprocess.SubprocessError):
        raise SystemExit("EMPTY_VM_TARGET_REJECTED")
