#!/usr/bin/env python3
"""Part 77 installer safety and regional draft checks, no block device writes."""
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "image/ubuntu/installer"))
import elvora_installer_model as model

class InstallerGate(unittest.TestCase):
    def test_preview_plan_no_target(self):
        plan = model.RegionalSettings("en_GB.UTF-8", "Europe/Warsaw", "us:intl").draft(
            model.sample_snapshot(), {"UTC", "Europe/Warsaw"})
        self.assertEqual(plan["schema"], "org.elvora.installer.draft.v1")
        self.assertEqual(plan["keyboard"], {"layout": "us", "variant": "intl"})
        self.assertIsNone(plan["target_disk"])
        self.assertFalse(plan["execution_permitted"])
        self.assertFalse(plan["execution_performed"])
        self.assertNotIn("disks", plan)
        self.assertNotIn("/dev/vda", json.dumps(plan))

    def test_invalid_preferences(self):
        for settings in (
            model.RegionalSettings(locale="pl_PL.UTF-8"),
            model.RegionalSettings(timezone="../../etc/shadow"),
            model.RegionalSettings(keyboard="us;format"),
        ):
            with self.assertRaises(ValueError):
                settings.draft(model.sample_snapshot(), {"UTC"})

    def test_disk_inventory(self):
        payload = {"blockdevices": [
            {"type": "disk", "path": "/dev/sda", "size": 1<<40, "model": " Disk ",
             "rm": False, "ro": False, "tran": "sata", "mountpoints": [None],
             "children": [{"type": "part", "mountpoints": ["/home/private"]}]},
            {"type": "disk", "path": "/dev/sdb", "size": 1<<30, "model": "USB", "rm": 1, "ro": 1,
             "tran": "usb", "mountpoints": [None]},
            {"type": "loop", "path": "/dev/loop0", "size": 1<<20},
            {"type": "disk", "path": "/tmp/not-a-device", "size": 100},
            {"type": "disk", "path": "/dev/zero-size", "size": 0},
        ]}
        disks = model.disk_inventory(payload)
        self.assertEqual([d["path"] for d in disks], ["/dev/sda", "/dev/sdb"])
        self.assertTrue(disks[0]["mounted"])
        self.assertTrue(disks[1]["removable"] and disks[1]["read_only"])
        self.assertFalse(disks[1]["mounted"])
        self.assertNotIn("private", json.dumps(disks))

    def test_disk_read_failure(self):
        with patch.object(model.subprocess, "run", side_effect=subprocess.TimeoutExpired("lsblk", 8)):
            disks, error = model.read_disks()
            self.assertEqual(disks, [])
            self.assertIn("unavailable", error)
        with patch.object(model.subprocess, "run", return_value=subprocess.CompletedProcess(
                model.LSBLK, 0, stdout='{"blockdevices":[]}', stderr="")) as run:
            self.assertEqual(model.read_disks(), ([], None))
            self.assertEqual(run.call_args.args[0], model.LSBLK)
            self.assertNotIn("shell", run.call_args.kwargs)

    def test_memory(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp) / "meminfo"
            p.write_text("MemTotal:       8388608 kB\nMemFree: 1 kB\n")
            self.assertEqual(model.ram_mib(p), 8192)
            self.assertIsNone(model.ram_mib(p.with_name("missing")))

    def test_integration(self):
        image = (ROOT / "build/ubuntu-live.sh").read_text()
        self.assertIn("bash build/install-installer.sh", image)
        self.assertIn("elvora-installer --self-test", image)
        self.assertLess(image.index("elvora-installer --self-test"), image.index("apt-get purge -y xvfb xauth"))
        desktop = (ROOT / "image/ubuntu/installer/org.elvora.Installer.desktop").read_text()
        self.assertIn("Exec=elvora-installer", desktop)
        self.assertIn("Icon=system-software-install", desktop)
        self.assertIn("(Preview)", desktop)

if __name__ == "__main__":
    unittest.main()
