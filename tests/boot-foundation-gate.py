#!/usr/bin/env python3
"""Unit tests for architecture-aware EFI layout and read-only inventory."""
import runpy
import struct
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
stage = runpy.run_path(str(REPO / "build/stage-efi.py"))["stage"]
inventory = runpy.run_path(str(REPO / "image/ubuntu/elvora-boot-status"))["inventory"]


def pe(path, machine):
    path.parent.mkdir(parents=True, exist_ok=True)
    header = bytearray(128)
    header[:2] = b"MZ"
    struct.pack_into("<I", header, 60, 64)
    header[64:68] = b"PE\0\0"
    struct.pack_into("<H", header, 68, machine)
    path.write_bytes(header)


class BootFoundation(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.live = self.root / "live"
        self.live.mkdir()
        (self.live / "initrd").write_bytes(b"initrd-test")
        self.loader = self.root / "usr/lib/systemd/boot/efi"

    def test_amd64(self):
        pe(self.loader / "systemd-bootx64.efi", 0x8664)
        pe(self.live / "vmlinuz", 0x8664)
        esp = stage(self.root, self.live, self.root / "esp", "amd64")
        self.assertTrue((esp / "EFI/BOOT/BOOTX64.EFI").is_file())
        self.assertIn("timeout 0\n", (esp / "loader/loader.conf").read_text())
        self.assertIn("default elvora-live.conf", (esp / "loader/loader.conf").read_text())
        for entry in ("elvora-live", "elvora-safe"):
            data = (esp / f"loader/entries/{entry}.conf").read_text()
            self.assertIn("boot=casper", data)
            self.assertEqual("nomodeset" in data, entry == "elvora-safe")
            for line in data.splitlines():
                if line.startswith(("linux ", "initrd ")):
                    self.assertTrue((esp / line.split()[1].lstrip("/")).is_file())
        self.assertEqual((esp / "casper/initrd").read_bytes(), b"initrd-test")
        with self.assertRaises(ValueError):
            stage(self.root, self.live, esp, "amd64")

    def test_arm64_layout_and_wrong_kernel(self):
        pe(self.loader / "systemd-bootaa64.efi", 0xAA64)
        pe(self.live / "vmlinuz", 0x8664)
        with self.assertRaises(ValueError):
            stage(self.root, self.live, self.root / "esp", "arm64")
        pe(self.live / "vmlinuz", 0xAA64)
        esp = stage(self.root, self.live, self.root / "esp", "arm64")
        self.assertTrue((esp / "EFI/BOOT/BOOTAA64.EFI").is_file())
        self.assertFalse((esp / "EFI/BOOT/BOOTX64.EFI").exists())

    def test_missing_and_invalid_files(self):
        with self.assertRaises(ValueError):
            stage(self.root, self.live, self.root / "esp", "amd64")
        pe(self.loader / "systemd-bootx64.efi", 0x8664)
        (self.live / "vmlinuz").write_bytes(b"invalid")
        with self.assertRaises(ValueError):
            stage(self.root, self.live, self.root / "esp", "amd64")

    def test_inventory(self):
        self.assertIsNone(inventory(self.root)["secure_boot"])
        self.assertFalse(inventory(self.root)["tpm2_detected"])
        var = self.root / "firmware/efi/efivars/SecureBoot-8be4df61-93ca-11d2-aa0d-00e098032b8c"
        var.parent.mkdir(parents=True)
        var.write_bytes(b"\x07\0\0\0\x01")
        tpm = self.root / "class/tpm/tpm0/tpm_version_major"
        tpm.parent.mkdir(parents=True)
        tpm.write_text("2\n")
        report = inventory(self.root)
        self.assertEqual(report["firmware"], "uefi")
        self.assertTrue(report["secure_boot"])
        self.assertTrue(report["tpm2_detected"])
        self.assertFalse(report["enrollment_performed"])
        var.write_bytes(b"\x07\0\0\0\x00")
        self.assertIs(inventory(self.root)["secure_boot"], False)
        tpm.write_text("1\n")
        self.assertFalse(inventory(self.root)["tpm2_detected"])

if __name__ == "__main__":
    unittest.main()
