#!/usr/bin/env python3
"""AMD64 live media policy: omit specialized server/SoC firmware, retain PC GPU/Wi-Fi."""
import json
import os
import re
import subprocess
from pathlib import Path

OPTIONAL = ("linux-firmware-qualcomm-misc", "linux-firmware-qualcomm-graphics",
            "linux-firmware-marvell-prestera", "linux-firmware-mellanox-spectrum",
            "linux-firmware-netronome", "linux-firmware-qlogic")
CONFIG = Path("/etc/dpkg/dpkg.cfg.d/80-elvora-optional-firmware")
MANIFEST = Path("/usr/share/elvora/optional-firmware.json")
VALID = re.compile(r"/(?:usr/)?lib/firmware/[A-Za-z0-9._+/@:-]+")

def eligible(paths):
    for name in paths:
        if VALID.fullmatch(name) and ".." not in Path(name).parts:
            yield Path(name)

def main():
    if os.geteuid() != 0 or subprocess.check_output(["dpkg", "--print-architecture"], text=True).strip() != "amd64":
        raise SystemExit("AMD64 image root required")
    if "ID=elvora" not in Path("/usr/lib/os-release").read_text().splitlines():
        raise SystemExit("Elvora image root required")
    selected = []
    removed = {}
    rules = set()
    for package in OPTIONAL:
        result = subprocess.run(["dpkg-query", "-L", package], capture_output=True, text=True)
        if result.returncode:
            continue
        selected.append(package)
        total = 0
        for path in eligible(result.stdout.splitlines()):
            # Never recursively remove directories; preserve shared directory structure.
            if path.is_dir() or not (path.is_file() or path.is_symlink()):
                continue
            total += path.lstat().st_size
            path.unlink()
            rules.add("path-exclude=" + str(path))
        removed[package] = total
    CONFIG.write_text("# Elvora slim AMD64 policy; restore with elvora-restore-firmware.\n" +
                      "\n".join(sorted(rules)) + "\n")
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps({"packages": selected, "uncompressed_bytes_removed": removed}, indent=2) + "\n")
    print(MANIFEST.read_text())

if __name__ == "__main__":
    main()
