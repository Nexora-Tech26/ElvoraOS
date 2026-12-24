"""Fail-closed authorization for explicitly selected, unused live install disks."""
import hashlib
import json
import os
import re
import stat
import subprocess
from pathlib import Path
import elvora_installer_model as model

SOURCE = Path("/cdrom/casper/filesystem.squashfs")

def command(*args):
    return subprocess.check_output(args, text=True, timeout=8).strip()

def live_block_reason():
    try:
        if not Path("/sys/firmware/efi").is_dir():
            return "UEFI was not detected. Start the live image using UEFI firmware."
        if "boot=casper" not in Path("/proc/cmdline").read_text().split():
            return "This session was not started from the Elvora live ISO."
        if not SOURCE.is_file() or SOURCE.is_symlink():
            return "The original live system image is missing from /cdrom/casper."
        fstype, opts = command("findmnt", "-n", "-o", "FSTYPE,OPTIONS", "--target", str(SOURCE)).split(maxsplit=1)
        if fstype != "iso9660" or "ro" not in opts.split(","):
            return "The live image must be mounted as a read-only ISO."
        efivars = list(Path("/sys/firmware/efi/efivars").glob("SecureBoot-*"))
        if len(efivars) != 1:
            return "Cannot verify Secure Boot. Check access to UEFI variables."
        flag = efivars[0].read_bytes()[4:5]
        if flag == b"\x01":
            return "Secure Boot is enabled. This build cannot install with Secure Boot enabled."
        if flag != b"\x00":
            return "Cannot verify the Secure Boot state."
        return None
    except (OSError, ValueError, subprocess.SubprocessError):
        return "Cannot verify the live media or firmware. Restart from the Elvora ISO."


def live_allowed():
    return live_block_reason() is None


def install_blockers(session_error, disk, automatic, encrypted):
    issues = [session_error] if session_error else []
    if not disk:
        issues.append("Choose a disk on the Storage page.")
    elif not eligible(disk):
        reason = model.disk_block_reason(disk, "uefi")
        if not reason:
            if disk.get("transport") not in {"nvme", "ata", "sata", "sas"}:
                reason = "Unsupported disk connection. In a VM, use a dedicated VirtIO block disk."
            else:
                reason = "Cannot verify the disk identity. Check the device path, serial number or WWN."
        issues.append(reason)
    if not automatic:
        issues.append("Manual partitioning is preview-only. Installation requires automatic partitioning.")
    if encrypted:
        issues.append("Encrypted installation is unavailable in this build. Continue only if an unencrypted disk is acceptable.")
    return issues


def fingerprint(disk):
    return hashlib.sha256(json.dumps([disk.get(k) for k in ("path","size_bytes","major_minor","serial","wwn")],
                                     separators=(",",":")).encode()).hexdigest()

def eligible(disk):
    if not disk or model.disk_block_reason(disk,"uefi") is not None:
        return False
    path=disk["path"]
    if re.fullmatch(r"/dev/vd[a-z]+",path):
        return True
    internal=(re.fullmatch(r"/dev/nvme[0-9]+n[0-9]+",path) and disk.get("transport")=="nvme") or (
        re.fullmatch(r"/dev/sd[a-z]+",path) and disk.get("transport") in {"sata","sas","ata"})
    return bool(internal and disk.get("major_minor") and (disk.get("serial") or disk.get("wwn")))

def validate_target(target, expected_size, expected_identity=None):
    if not live_allowed() or os.geteuid() != 0:
        raise ValueError("A UEFI live ISO with Secure Boot disabled is required")
    disks, error = model.read_disks()
    current = [disk for disk in disks if disk["path"] == target]
    if error or len(current) != 1 or not eligible(current[0]) or current[0]["size_bytes"] != expected_size:
        raise ValueError("Target is not an eligible unused disk")
    disk=current[0]
    identity=fingerprint(disk)
    if expected_identity is None:
        if not re.fullmatch(r"/dev/vd[a-z]+",target) or disk["partitions"] or disk["partition_table"]!="unknown":
            raise ValueError("Explicit disk identity required")
    elif identity != expected_identity:
        raise ValueError("Selected disk identity changed")
    # Identify the live medium independently of the GUI.
    source=command("findmnt","-n","-o","SOURCE","--target",str(SOURCE))
    if not source.startswith("/dev/"):
        raise ValueError("Cannot identify live medium")
    backing=command("lsblk","-s","-nrpo","PATH",source).splitlines()
    if not backing or target in backing or target==source:
        raise ValueError("Live medium cannot be selected")
    info = os.stat(target, follow_symlinks=False)
    if not stat.S_ISBLK(info.st_mode):
        raise ValueError("Target must be a whole block device")
    sysdev = Path("/sys/dev/block")/f"{os.major(info.st_rdev)}:{os.minor(info.st_rdev)}"
    if disk.get("major_minor") and disk["major_minor"] != sysdev.name:
        raise ValueError("Device number changed")
    if (sysdev/"partition").exists() or any((sysdev/"holders").iterdir()):
        raise ValueError("Target is not an unused whole disk")
    for child in sysdev.iterdir():
        if (child/"partition").exists() and any((child/"holders").iterdir()):
            raise ValueError("Active partition holder")
    if command("blockdev", "--getss", target) != "512":
        raise ValueError("Only 512-byte logical sectors are supported")
    signatures=set(command("wipefs","--no-act","--noheadings","--output","TYPE",target).split())
    if not signatures.issubset({"gpt","PMBR","dos"}):
        raise ValueError("Unsupported existing disk signature")
    if expected_identity is None and signatures:
        raise ValueError("Existing disk signature")
    return identity

if __name__ == "__main__":
    import sys
    try:
        print(validate_target(sys.argv[1], int(sys.argv[2]), sys.argv[3] if len(sys.argv)==4 else None))
    except (ValueError, OSError, subprocess.SubprocessError):
        raise SystemExit("LIVE_TARGET_REJECTED")
