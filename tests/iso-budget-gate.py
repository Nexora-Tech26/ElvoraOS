#!/usr/bin/env python3
"""Measure the actual AMD64 ISO against the verified successful Part 83 build."""
import json
import runpy
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# GitHub Actions run 50685201931: xorriso produced 1,069,916 2048-byte sectors.
BASELINE_BYTES = 1_069_916 * 2048
MIN_SAVING_BYTES = 500_000_000
MAX_BYTES = BASELINE_BYTES - MIN_SAVING_BYTES

def report(size):
    return {"baseline_part": 83, "baseline_bytes": BASELINE_BYTES,
            "actual_bytes": size, "saved_bytes": BASELINE_BYTES - size,
            "required_saving_bytes": MIN_SAVING_BYTES, "target_max_bytes": MAX_BYTES,
            "target_met": size <= MAX_BYTES}

def verify(path):
    if not path.is_file() or path.stat().st_size <= 0:
        raise SystemExit("Missing ISO")
    data = report(path.stat().st_size)
    rendered = json.dumps(data, indent=2)
    (path.parent / "iso-size-budget.json").write_text(rendered + "\n")
    print(rendered)
    if not data["target_met"]:
        raise SystemExit("ISO has not yet saved the required 500 MB")

class BudgetGate(unittest.TestCase):
    def test_limit(self):
        self.assertEqual(BASELINE_BYTES, 2191187968)
        self.assertTrue(report(MAX_BYTES)["target_met"])
        self.assertFalse(report(MAX_BYTES + 1)["target_met"])
        self.assertEqual(report(MAX_BYTES)["saved_bytes"], 500_000_000)

    def test_firmware_scope(self):
        model = runpy.run_path(str(ROOT / "image/ubuntu/slim/elvora-slim-firmware.py"))
        paths = ["/usr/lib/firmware/qcom/foo.bin", "/lib/firmware/other.bin",
                 "/etc/passwd", "/usr/lib/firmware/../other", "/lib/firmware/*"]
        self.assertEqual(list(map(str, model["eligible"](paths))), paths[:2])
        for package in ("linux-firmware-amd-graphics", "linux-firmware-intel-wireless",
                        "linux-firmware-nvidia-graphics", "linux-firmware-realtek",
                        "linux-firmware-qualcomm-wireless"):
            self.assertNotIn(package, model["OPTIONAL"])
        trim = (ROOT / "build/trim-iso.sh").read_text()
        self.assertIn('if [[ $arch == amd64 ]]', trim)

    def test_live_and_installed_initramfs(self):
        build = (ROOT / "build/ubuntu-live.sh").read_text()
        self.assertIn('part=136', build)
        self.assertLess(build.index('sudo cp "$root/boot/initrd.img-'), build.index('sudo rm -f "$root/boot/initrd.img-'))
        self.assertIn('compress_args=(-comp xz -b 1M)', build)
        engine = (ROOT / "image/ubuntu/installer/elvora-install-image").read_text()
        self.assertIn('update-initramfs -c', engine)
        self.assertIn('update-initramfs -u', engine)
        hybrid = (ROOT / "build/make-hybrid-iso.sh").read_text()
        self.assertIn('build/make-signed-uki.sh', hybrid)
        self.assertIn('elvora-safe.efi', hybrid)
        self.assertIn(' -append_partition 2 ', hybrid)
        self.assertIn('elvora-install-office', build)

    def test_receipt(self):
        model = runpy.run_path(str(ROOT / "image/ubuntu/oobe/elvora_oobe.py"))
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "receipt.json"
            self.assertIsNone(model["installation_receipt"](path))
            data = {"version":1,"part":84,"storage":"luks2","account_configured":True,"first_boot":"welcome"}
            path.write_text(json.dumps(data))
            self.assertEqual(model["installation_receipt"](path), data)
            data["password"] = "not-allowed"
            path.write_text(json.dumps(data))
            self.assertIsNone(model["installation_receipt"](path))

if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--verify":
        verify(Path(sys.argv[2]))
    else:
        unittest.main()
