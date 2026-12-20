"""Part 78: read-only discovery and validated in-memory disk plans."""
import json
import platform
import runpy
import subprocess
from dataclasses import dataclass
from pathlib import Path
from zoneinfo import available_timezones

LOCALES = {
    "en_US.UTF-8": "English (United States)",
    "en_GB.UTF-8": "English (United Kingdom)",
    "en_CA.UTF-8": "English (Canada)",
    "en_AU.UTF-8": "English (Australia)",
}
KEYBOARDS = {
    "us": "English (US)", "gb": "English (UK)", "pl": "Polish (programmers)",
    "de": "German", "fr": "French", "es": "Spanish", "us:intl": "English (US, international)",
}
ARCHES = {"x86_64": "amd64", "aarch64": "arm64", "amd64": "amd64", "arm64": "arm64"}
LSBLK = ("lsblk", "--json", "--bytes", "--output",
         "NAME,PATH,TYPE,SIZE,MODEL,TRAN,RM,RO,MOUNTPOINTS,PTTYPE,FSTYPE,PARTTYPE")

def timezones():
    return ["UTC"] + sorted(available_timezones() - {"UTC"})

def current_timezone(zones):
    for candidate in (Path("/etc/timezone"),):
        try:
            value = candidate.read_text().strip()
            if value in zones:
                return value
        except OSError:
            pass
    try:
        value = str(Path("/etc/localtime").resolve()).split("/zoneinfo/", 1)[-1]
        if value in zones:
            return value
    except OSError:
        pass
    return "UTC"

def disk_inventory(payload):
    """List physical disks and partitions without exposing labels or mount paths."""
    if not isinstance(payload, dict) or not isinstance(payload.get("blockdevices"), list):
        raise ValueError("Invalid block device inventory")

    def contains_mount(node):
        mounts = node.get("mountpoints")
        # Null MOUNTPOINTS is normal for an unmounted disk.
        if isinstance(mounts, list) and any(x for x in mounts):
            return True
        if isinstance(mounts, str) and mounts.strip():
            return True
        return any(contains_mount(c) for c in node.get("children") or [] if isinstance(c, dict))

    def partition(node):
        return {"path": str(node.get("path") or "Unknown"),
                "size_bytes": node.get("size") if type(node.get("size")) is int else 0,
                "filesystem": str(node.get("fstype") or "unknown"),
                "partition_type": str(node.get("parttype") or "unknown"),
                "mounted": contains_mount(node)}

    result = []
    for node in payload["blockdevices"]:
        if not isinstance(node, dict) or node.get("type") != "disk":
            continue
        path, size = node.get("path"), node.get("size")
        if not isinstance(path, str) or not path.startswith("/dev/") or not isinstance(size, int) or isinstance(size, bool) or size <= 0:
            continue
        result.append({
            "path": path, "size_bytes": size,
            "model": str(node.get("model") or "Unknown model").strip(),
            "transport": str(node.get("tran") or "unknown"),
            "removable": bool(node.get("rm") in (True, 1, "1")),
            "read_only": bool(node.get("ro") in (True, 1, "1")),
            "mounted": contains_mount(node),
            "partition_table": str(node.get("pttype") or "unknown"),
            "partitions": [partition(child) for child in node.get("children") or []
                           if isinstance(child, dict) and child.get("type") == "part"],
            "has_holders": any(
                child.get("type") != "part" or bool(child.get("children"))
                for child in node.get("children") or [] if isinstance(child, dict)),
            "disk_filesystem": str(node.get("fstype") or ""),
        })
    return result

def read_disks():
    try:
        result = subprocess.run(LSBLK, capture_output=True, text=True, timeout=8, check=True)
        return disk_inventory(json.loads(result.stdout)), None
    except (OSError, ValueError, subprocess.SubprocessError):
        return [], "Disk inventory unavailable. Refresh before continuing to a future disk-selection step."

def ram_mib(path=Path("/proc/meminfo")):
    try:
        for line in path.read_text().splitlines():
            if line.startswith("MemTotal:"):
                return int(line.split()[1]) // 1024
    except (OSError, ValueError, IndexError):
        pass
    return None

def snapshot():
    disks, error = read_disks()
    # Reuse the read-only, tested Part 71/73/74 firmware reader.
    try:
        boot = runpy.run_path("/usr/local/bin/elvora-boot-status")["inventory"]()
    except (OSError, KeyError, ValueError):
        boot = {"firmware": "unknown", "secure_boot": None, "tpm2_detected": None}
    return {
        "architecture": ARCHES.get(platform.machine(), "unsupported"),
        "memory_mib": ram_mib(),
        "firmware": boot["firmware"],
        "secure_boot": boot["secure_boot"],
        "tpm2_detected": boot["tpm2_detected"],
        "disks": disks, "disk_error": error,
    }

@dataclass(frozen=True)
class RegionalSettings:
    locale: str = "en_US.UTF-8"
    timezone: str = "UTC"
    keyboard: str = "us"

    def validate(self, zones=None):
        if self.locale not in LOCALES:
            raise ValueError("Choose a supported English locale")
        if self.timezone not in (zones if zones is not None else timezones()):
            raise ValueError("Choose a valid timezone")
        if self.keyboard not in KEYBOARDS:
            raise ValueError("Choose a supported keyboard layout")
        return self

    def draft(self, system, zones=None):
        self.validate(zones)
        keyboard, _, variant = self.keyboard.partition(":")
        # This version is explicitly not executable, not accepted as a disk plan.
        return {
            "schema": "org.elvora.installer.draft.v1",
            "mode": "preview-only", "execution_permitted": False,
            "execution_performed": False, "target_disk": None,
            "locale": self.locale, "timezone": self.timezone,
            "keyboard": {"layout": keyboard, "variant": variant},
            "architecture": system.get("architecture", "unknown"),
            "firmware": system.get("firmware", "unknown"),
            "secure_boot": system.get("secure_boot"),
            "tpm2_detected": system.get("tpm2_detected"),
        }

def sample_snapshot():
    """Deterministic UI-test fixture, not host disks."""
    return {"architecture": "amd64", "memory_mib": 8192, "firmware": "uefi",
            "secure_boot": True, "tpm2_detected": True, "disk_error": None,
            "disks": [{"path": "/dev/vda", "size_bytes": 64 * 1024**3,
                       "model": "Test disk", "transport": "virtio",
                       "removable": False, "read_only": False, "mounted": False,
                       "partition_table": "unknown", "partitions": [], "has_holders": False,
                       "disk_filesystem": ""}]}

MIB = 1024**2
MIN_ROOT_MIB = 16 * 1024
EFI_MIB = 1024
RESERVED_MIB = 4

def disk_block_reason(disk, firmware):
    """Conservative preview eligibility, never permission to erase a device."""
    if firmware != "uefi":
        return "UEFI firmware is required for this GPT preview."
    if disk.get("read_only") or disk.get("mounted") or disk.get("has_holders"):
        return "Disk is read-only, mounted or has active dependent devices."
    if disk.get("removable") or disk.get("transport") == "usb":
        return "Removable and USB disks are excluded to protect live media."
    if disk.get("disk_filesystem"):
        return "Whole-disk filesystem or storage signature detected."
    if disk.get("size_bytes", 0) // MIB < EFI_MIB + MIN_ROOT_MIB + RESERVED_MIB:
        return "Disk is too small (at least 17 GiB plus alignment space required)."
    if disk.get("partition_table") not in ("unknown", "gpt", "dos"):
        return "Unsupported partition table."
    return None

def os_hint(partition):
    # Signatures alone cannot prove an operating system is installed.
    fs = partition.get("filesystem", "").lower()
    kind = partition.get("partition_type", "").lower()
    if kind == "c12a7328-f81f-11d2-ba4b-00a0c93ec93b":
        return "EFI System Partition"
    if fs in ("ntfs", "bitlocker"):
        return "Possible Windows data or system volume"
    if fs in ("ext4", "btrfs", "xfs", "crypto_luks"):
        return "Possible Linux data or system volume"
    return "Existing partition"

def disk_plan(system, target, mode="automatic", root_mib=None, confirmed=False, *,
              encrypted=False, recovery_ack=False):
    """Return a strictly non-executable GPT replacement preview."""
    if system.get("disk_error"):
        raise ValueError("Refresh failed storage inventory.")
    disks = [d for d in system.get("disks", []) if d.get("path") == target]
    if len(disks) != 1:
        raise ValueError("Select exactly one detected disk.")
    disk = disks[0]
    reason = disk_block_reason(disk, system.get("firmware"))
    if reason:
        raise ValueError(reason)
    if confirmed is not True:
        raise ValueError("Acknowledge that future installation would replace all existing partitions.")
    if type(encrypted) is not bool:
        raise ValueError("Invalid encryption selection.")
    if encrypted and recovery_ack is not True:
        raise ValueError("Acknowledge that recovery information must be saved separately before installation.")
    if mode not in ("automatic", "manual"):
        raise ValueError("Choose a supported planning mode.")
    available = disk["size_bytes"] // MIB - EFI_MIB - RESERVED_MIB
    if mode == "automatic":
        root_mib = available
    if type(root_mib) is not int or not MIN_ROOT_MIB <= root_mib <= available:
        raise ValueError("Root size must fit the disk and be at least 16 GiB.")
    return {"schema": "org.elvora.installer.storage-preview.v1",
            "target_disk": target, "partition_table": "gpt",
            "mode": mode, "replaces_existing_partitions": True,
            "execution_permitted": False, "execution_performed": False,
            "partitions": [
                {"purpose": "EFI", "filesystem": "fat32", "size_mib": EFI_MIB},
                {"purpose": "Root", "filesystem": "ext4", "size_mib": root_mib,
                 "container": "LUKS2" if encrypted else None},
            ],
            "encryption": {"enabled": encrypted, "format": "LUKS2" if encrypted else None,
                           "recovery_required": encrypted, "recovery_saved": False,
                           "header_backup_required": encrypted, "tpm_auto_unlock": False,
                           "tpm_hardware_ready": system.get("secure_boot") is True and system.get("tpm2_detected") is True},
            "reserved_mib": RESERVED_MIB, "unallocated_mib": available - root_mib,
            "existing_partition_count": len(disk.get("partitions", []))}
