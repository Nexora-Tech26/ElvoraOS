"""Part 77: read-only discovery and validated in-memory installer draft."""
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
         "NAME,PATH,TYPE,SIZE,MODEL,TRAN,RM,RO,MOUNTPOINTS")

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
    """List physical disks only; no target eligibility or write operations."""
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
                       "removable": False, "read_only": False, "mounted": False}]}
