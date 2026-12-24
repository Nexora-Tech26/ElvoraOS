#!/usr/bin/env python3
import os
import runpy
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
stage=runpy.run_path(str(ROOT/"build/stage-efi.py"))
class Gate(unittest.TestCase):
    def profile(self,arch):
        return subprocess.check_output(["bash","-ec",'source build/architecture.sh; printf "%s|%s|%s|%s|%s" "$arch" "$efi_arch" "$fallback" "$host_machine" "$mirror"'],cwd=ROOT,env={**os.environ,"ELVORA_ARCH":arch},text=True)
    def test_native_app_inventory(self):
        apps=runpy.run_path(str(ROOT/"tests/part141-apps.py"))
        for arch,other in [('amd64','arm64'),('arm64','amd64')]:
            records=[f"{pkg}|{arch}|installed" for pkg in apps['PACKAGES']]
            records[-1]=records[-1].replace(arch,'all')
            apps['check'](arch,'\n'.join(records))
            for invalid in [records[1:], [r.replace(arch,other) for r in records],
                            [r.replace('installed','unpacked') for r in records]]:
                with self.assertRaises(ValueError):
                    apps['check'](arch,'\n'.join(invalid))

    def test_profiles(self):
        self.assertEqual(self.profile("amd64"),"amd64|x64|BOOTX64.EFI|x86_64|http://archive.ubuntu.com/ubuntu")
        self.assertEqual(self.profile("arm64"),"arm64|aa64|BOOTAA64.EFI|aarch64|http://ports.ubuntu.com/ubuntu-ports")
        with self.assertRaises(subprocess.CalledProcessError): self.profile("i386")
    def test_signed_arm(self):
        with tempfile.TemporaryDirectory() as d:
            base=Path(d); signed=base/"signed"; signed.mkdir()
            for name in ("boot-manager.efi","elvora-live.efi","elvora-safe.efi"):
                b=bytearray(128); b[:2]=b"MZ";struct.pack_into("<I",b,60,64);b[64:68]=b"PE\0\0";struct.pack_into("<H",b,68,0xAA64)
                (signed/name).write_bytes(b)
            dest=stage["stage_signed"](signed,base/"esp","arm64")
            self.assertTrue((dest/"EFI/BOOT/BOOTAA64.EFI").is_file())
            self.assertFalse((dest/"EFI/BOOT/BOOTX64.EFI").exists())
            with self.assertRaises(ValueError): stage["stage_signed"](signed,base/"wrong","amd64")
    def test_console(self):
        self.assertIn("console=ttyAMA0",stage["boot_options"]("arm64"))
        self.assertIn("console=ttyS0",stage["boot_options"]("amd64"))
        self.assertIn("nomodeset",stage["boot_options"]("arm64",True))
        self.assertNotIn("console=ttyS0",stage["boot_options"]("arm64"))
    def test_one_target(self):
        workflow=(ROOT/".github/workflows/elvora-foundation-image.yml").read_text()
        self.assertIn("inputs.architecture || 'amd64'",workflow)
        self.assertIn("ubuntu-24.04-arm",workflow)
        self.assertNotIn("matrix:",workflow)
        self.assertIn("test \"${#images[@]}\" -eq 1",workflow)
if __name__=="__main__": unittest.main()
