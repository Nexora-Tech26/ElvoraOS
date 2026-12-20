#!/usr/bin/env python3
import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("elvora_tools", Path(__file__).resolve().parents[1] / "image/ubuntu/app-suite/elvora_tools.py")
tools = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tools)

class Gate(unittest.TestCase):
    def test_inventory(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            for address, vendor, cls, module in [
                ("0000:01:00.0", "0x10de", "0x030000", "nouveau"),
                ("0000:02:00.0", "0x1002", "0x030000", "amdgpu"),
                ("0000:03:00.0", "0x8086", "0x030000", "i915"),
                ("0000:04:00.0", "0x8086", "0x020000", "igc"),
            ]:
                p = root / "bus/pci/devices" / address
                p.mkdir(parents=True)
                for key, value in {"class": cls, "vendor": vendor, "device": "0x1234"}.items():
                    (p / key).write_text(value)
                (p / "driver").symlink_to(root / "drivers" / module)
            (root / "class/bluetooth/hci0").mkdir(parents=True)
            result = tools.inventory(root)
            self.assertEqual([d["vendor"] for d in result["devices"][:3]], ["NVIDIA", "AMD", "Intel"])
            self.assertEqual(result["devices"][0]["driver"], "nouveau")
            self.assertEqual(result["devices"][-1]["kind"], "Network")
            self.assertEqual(result["bluetooth_controllers"], 1)
            self.assertEqual(len(result["advice"]), 3)
            self.assertIsNone(result["secure_boot"])

    def test_empty(self):
        with tempfile.TemporaryDirectory() as tmp:
            self.assertIn("No PCI GPU", tools.inventory(Path(tmp))["advice"][0])

    def test_checksum_compare(self):
        with tempfile.TemporaryDirectory() as tmp:
            a = Path(tmp) / "a"
            b = Path(tmp) / "b"
            a.write_text("abc")
            b.write_text("def")
            self.assertEqual(tools.checksum(a), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
            self.assertIn("-abc", tools.compare(a,b))
            self.assertEqual(tools.compare(a,a), "Files have identical text.")
            self.assertIn("ba7816", tools.checksum_report([a,b]))
            b.write_bytes(b"\0")
            with self.assertRaises(ValueError):
                tools.compare(a,b)
            b.write_bytes(b"a" * (tools.MAX_TEXT+1))
            with self.assertRaises(ValueError):
                tools.compare(a,b)

    def test_reject_special(self):
        import os
        with tempfile.TemporaryDirectory() as tmp:
            fifo = Path(tmp) / "fifo"
            os.mkfifo(fifo)
            self.assertRaises(ValueError, tools.checksum, fifo)
            self.assertIn("Not a regular file", tools.checksum_report([fifo]))
            symlink = Path(tmp) / "link"
            symlink.symlink_to("/etc/passwd")
            self.assertRaises(OSError, tools.checksum, symlink)

if __name__ == "__main__":
    unittest.main()
