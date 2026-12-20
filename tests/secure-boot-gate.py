#!/usr/bin/env python3
"""Unit-test the signed-only ESP layout and UKI structural verification."""
import runpy
import struct
import tempfile
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
stage = runpy.run_path(str(REPO / "build/stage-efi.py"))
validate = runpy.run_path(str(REPO / "build/validate-uki.py"))


def pe(path, machine, payloads):
    # Synthetic PE fixture; real Authenticode verification runs with sbsign
    # and sbverify against actual binaries in the image build.
    header = bytearray(512)
    header[:2] = b"MZ"
    struct.pack_into("<I", header, 60, 64)
    header[64:68] = b"PE\0\0"
    struct.pack_into("<HH", header, 68, machine, len(payloads))
    offset = 512
    data = b""
    for index, (name, payload) in enumerate(payloads.items()):
        pos = 88 + 40 * index
        header[pos:pos + len(name)] = name.encode()
        struct.pack_into("<IIII", header, pos + 8, len(payload), 0x1000*(index+1), len(payload), offset)
        data += payload
        offset += len(payload)
    path.write_bytes(header + data)


class SecureBootGate(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.signed = self.root / "signed"
        self.signed.mkdir()
        self.kernel = self.root / "kernel"
        self.initrd = self.root / "initrd"
        self.kernel.write_bytes(b"test-kernel")
        self.initrd.write_bytes(b"test-initrd")
        self.cmd = stage["DEFAULT_OPTIONS"]

    def payload(self, cmd=None):
        return {".linux": self.kernel.read_bytes(), ".initrd": self.initrd.read_bytes(),
                ".cmdline": (cmd or self.cmd).encode() + b"\0", ".osrel": b"ID=elvora\n"}

    def test_signed_layout(self):
        for name in ("boot-manager.efi", "elvora-live.efi", "elvora-safe.efi"):
            pe(self.signed / name, 0x8664, self.payload())
        esp = stage["stage_signed"](self.signed, self.root / "esp", "amd64")
        self.assertTrue((esp / "EFI/BOOT/BOOTX64.EFI").is_file())
        self.assertFalse((esp / "casper").exists())
        for name in ("elvora-live", "elvora-safe"):
            entry = (esp / f"loader/entries/{name}.conf").read_text()
            self.assertIn(f"efi /EFI/Elvora/{name}.efi", entry)
            self.assertNotIn("options ", entry)
            self.assertNotIn("initrd ", entry)
        self.assertIn("editor no", (esp / "loader/loader.conf").read_text())
        with self.assertRaises(ValueError):
            stage["stage_signed"](self.signed, self.root / "wrong", "arm64")

    def test_validate_payload_and_corruption(self):
        uki = self.root / "uki.efi"
        pe(uki, 0x8664, self.payload())
        validate["verify_payload"](uki, self.kernel, self.initrd, self.cmd)
        self.initrd.write_bytes(b"fake-initrd")
        with self.assertRaises(ValueError):
            validate["verify_payload"](uki, self.kernel, self.initrd, self.cmd)

    def test_bad_command_line(self):
        uki = self.root / "uki.efi"
        pe(uki, 0x8664, self.payload("altered"))
        with self.assertRaises(ValueError):
            validate["verify_payload"](uki, self.kernel, self.initrd, self.cmd)

    def test_build_policy(self):
        signer = (REPO / "build/make-signed-uki.sh").read_text()
        self.assertIn("umask 077", signer)
        self.assertIn("trap 'rm -rf", signer)
        self.assertIn('if sbverify --cert "$cert" "$private/tampered.efi"', signer)
        self.assertNotIn('install -m644 "$key"', signer)
        smoke = (REPO / "tests/boot-iso-smoke.sh").read_text()
        self.assertIn("secure_boot=enabled", smoke)
        self.assertIn("--secure-boot", smoke)
        self.assertIn("virt-fw-vars --input /usr/share/OVMF", smoke)


if __name__ == "__main__":
    unittest.main()
