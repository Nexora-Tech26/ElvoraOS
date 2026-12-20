"""Read-only hardware inventory and local file utilities."""
import argparse
import difflib
import hashlib
import json
import os
import platform
import shutil
import stat
import subprocess
from pathlib import Path

VENDORS = {"0x10de": "NVIDIA", "0x1002": "AMD", "0x8086": "Intel"}
MAX_TEXT = 256 * 1024

def read(path):
    try:
        return path.read_text().strip()
    except OSError:
        return ""

def driver(device):
    link = device / "driver"
    return link.resolve().name if link.is_symlink() else None

def inventory(root=Path("/sys")):
    devices = []
    for device in sorted((root / "bus/pci/devices").glob("*")):
        cls = read(device / "class")
        kind = {"03": "Graphics", "02": "Network", "04": "Multimedia"}.get(cls[2:4])
        if not kind:
            continue
        vendor = read(device / "vendor")
        devices.append(dict(kind=kind, vendor=VENDORS.get(vendor, vendor or "Unknown"),
                            pci_id=read(device / "device"), driver=driver(device)))
    bluetooth = len(list((root / "class/bluetooth").glob("hci*")))
    network = [{"interface": p.name, "driver": driver(p / "device")}
               for p in sorted((root / "class/net").glob("*")) if p.name != "lo"]
    gpus = [d for d in devices if d["kind"] == "Graphics"]
    advice = []
    for gpu in gpus:
        if gpu["vendor"] == "NVIDIA":
            advice.append("NVIDIA: use Ubuntu's recommended driver from its signed archive; no automatic installation.")
        elif gpu["vendor"] in ("AMD", "Intel"):
            advice.append(gpu["vendor"] + ": use kernel graphics modules and distribution Mesa packages.")
    if not gpus:
        advice.append("No PCI GPU detected; virtual or non-PCI graphics may be present.")
    efi = root / "firmware/efi/efivars"
    secure = None
    for p in efi.glob("SecureBoot-*"):
        try:
            raw = p.read_bytes()
            if len(raw) >= 5:
                secure = raw[4] == 1
        except OSError:
            pass
    temperatures = []
    for sensor in sorted((root / "class/hwmon").glob("hwmon*")):
        name = read(sensor / "name") or sensor.name
        for temp in sorted(sensor.glob("temp*_input")):
            try:
                value = int(read(temp)) / 1000
                if -40 <= value <= 200:
                    temperatures.append({"sensor": name, "label": read(temp.with_name(temp.name.replace("_input", "_label"))) or temp.stem, "celsius": value})
            except ValueError:
                pass
    return dict(temperatures=temperatures, kernel=platform.release(), architecture=platform.machine(),
                devices=devices, network=network, bluetooth_controllers=bluetooth,
                secure_boot=secure, advice=list(dict.fromkeys(advice)),
                tools={n: bool(shutil.which(n)) for n in
                       ("ubuntu-drivers", "glxinfo", "vulkaninfo", "wpctl", "bluetoothctl", "nmcli")})

def hardware_summary():
    report = inventory()
    secure = report["secure_boot"]
    lines = ["System", f'{report["architecture"]} • Linux {report["kernel"]}',
             "Secure Boot: " + ("Enabled" if secure is True else "Disabled" if secure is False else "Unknown"),
             "", "Devices"]
    for device in report["devices"]:
        lines.append(f'{device["kind"]}: {device["vendor"]} {device["pci_id"]} — {device["driver"] or "No bound driver"}')
    if not report["devices"]:
        lines.append("No matching PCI devices detected.")
    lines += ["", "Connectivity", f'Bluetooth controllers: {report["bluetooth_controllers"]}']
    lines += [f'{n["interface"]}: {n["driver"] or "No PCI/USB driver reported"}' for n in report["network"]]
    lines += ["", "Temperatures"]
    lines += [f'{t["sensor"]} / {t["label"]}: {t["celsius"]:.1f} °C' for t in report["temperatures"]]
    if not report["temperatures"]:
        lines.append("No readable sensors.")
    return "\n".join(lines + ["", "Driver guidance"] + report["advice"])


def recommended():
    if not shutil.which("ubuntu-drivers"):
        return "Ubuntu driver discovery is not installed."
    try:
        result = subprocess.run(["ubuntu-drivers", "devices"], capture_output=True,
                                text=True, timeout=30, check=False)
        if result.returncode:
            return "Driver discovery failed. Refresh package metadata and try again.\n" + result.stderr[:4000]
        return result.stdout.strip() or "No additional drivers reported. If package metadata is empty, refresh it first."
    except (OSError, subprocess.TimeoutExpired) as exc:
        return "Driver discovery unavailable: " + str(exc)

def open_regular(path):
    # Reject pipes, special files and symlinks before opening or reading.
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    try:
        if not stat.S_ISREG(os.fstat(fd).st_mode):
            raise ValueError("Not a regular file")
        return os.fdopen(fd, "rb")
    except BaseException:
        os.close(fd)
        raise

def checksum(path):
    with open_regular(path) as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()

def checksum_report(paths):
    lines = []
    for path in paths:
        try:
            lines.append(f"{checksum(path)}  {str(path)!r}")
        except (OSError, ValueError) as exc:
            lines.append(f"{str(path)!r}: {exc}")
    return "\n".join(lines)

def text_lines(path):
    with open_regular(path) as stream:
        data = stream.read(MAX_TEXT + 1)
    if len(data) > MAX_TEXT or b"\0" in data:
        raise ValueError("Choose UTF-8 text files of at most 256 KiB.")
    return data.decode("utf-8").splitlines(keepends=True)

def compare(first, second):
    a, b = text_lines(first), text_lines(second)
    if a == b:
        return "Files have identical text."
    # Bound quadratic difflib cost for adversarial/repetitive inputs.
    if len(a) * len(b) > 4_000_000:
        raise ValueError("Too many lines to compare safely.")
    return "".join(difflib.unified_diff(a, b, fromfile=str(first), tofile=str(second)))[:200_000]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("hardware")
    sub.add_parser("drivers")
    sums = sub.add_parser("checksum")
    sums.add_argument("paths", nargs="+")
    diff = sub.add_parser("compare")
    diff.add_argument("first")
    diff.add_argument("second")
    args = parser.parse_args()
    if args.command == "hardware":
        print(json.dumps(inventory(), indent=2))
    elif args.command == "drivers":
        print(recommended())
    elif args.command == "checksum":
        print(checksum_report(args.paths))
    else:
        print(compare(args.first, args.second))

if __name__ == "__main__":
    main()
