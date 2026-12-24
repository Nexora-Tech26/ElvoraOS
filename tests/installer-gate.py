#!/usr/bin/env python3
"""Part 78 installer safety and regional draft checks, no block device writes."""
import json
import runpy
import socket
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
            model.RegionalSettings(locale="bad_LOCALE"),
            model.RegionalSettings(timezone="../../etc/shadow"),
            model.RegionalSettings(keyboard="us;format"),
        ):
            with self.assertRaises(ValueError):
                settings.draft(model.sample_snapshot(), {"UTC"})

    def test_global_regions(self):
        import elvora_regions as regions
        entries = regions.cities()
        self.assertGreater(len(entries), 350)
        self.assertGreater(len(regions.countries()), 200)
        self.assertGreater(len(model.LOCALES), 50)
        self.assertGreater(len(model.KEYBOARDS), 25)
        for zone, country in (("Europe/Warsaw", "PL"), ("Asia/Shanghai", "CN"), ("America/New_York", "US"), ("Australia/Sydney", "AU")):
            city = next(c for c in entries if c.zone == zone)
            self.assertEqual(city.country, country)
            x, y = regions.project(city.latitude,city.longitude,720,360)
            self.assertEqual(regions.nearest([city],x,y,720,360),city)
        self.assertIsNone(regions.nearest(entries,360,360,720,360,1))
        self.assertAlmostEqual(regions.angle("+5215",2),52.25)
        self.assertAlmostEqual(regions.angle("-0740030",3),-74.0083333)
        for code in ("pl_PL.UTF-8","zh_CN.UTF-8","ja_JP.UTF-8","ar_EG.UTF-8"):
            model.RegionalSettings(locale=code).validate()

    def test_regional_settings_execution_validation(self):
        from elvora_region_apply import parse
        self.assertEqual(parse({"locale":"pl_PL.UTF-8","timezone":"Europe/Warsaw","keyboard":"pl"}).locale,"pl_PL.UTF-8")
        for data in ({}, {"locale":"pl_PL.UTF-8","timezone":"../../etc/shadow","keyboard":"pl"},
                     {"locale":"pl_PL.UTF-8","timezone":"UTC","keyboard":"pl;bad"}):
            with self.assertRaises(ValueError):
                parse(data)

    def test_installation_diagnostics(self):
        import elvora_vm_target as target
        disk = dict(model.sample_snapshot()["disks"][0], size_bytes=20_000_000_000)
        self.assertEqual(target.install_blockers(None, disk, True, False), [])
        issues = target.install_blockers("Missing UEFI", disk, False, True)
        self.assertEqual(len(issues), 3)
        self.assertIn("Missing UEFI", issues)
        for changes, text in [({"size_bytes": 16 * 1024**3}, "too small"),
                              ({"mounted": True}, "mounted"),
                              ({"transport": "usb"}, "USB"),
                              ({"path": "/dev/sda", "transport": "sata", "serial": "", "wwn": ""}, "identity")]:
            result = target.install_blockers(None, {**disk, **changes}, True, False)
            self.assertEqual(len(result), 1)
            self.assertIn(text, result[0])
        with patch.object(target.Path, "is_dir", return_value=False):
            self.assertIn("UEFI", target.live_block_reason())
            self.assertFalse(target.live_allowed())

    def test_live_vm_target_restrictions(self):
        import elvora_vm_target as target
        disk = model.sample_snapshot()["disks"][0]
        self.assertTrue(target.eligible(disk))
        for changes in ({"path":"/dev/sda"}, {"path":"/dev/nvme0n1"}, {"path":"/dev/loop0"},
                        {"mounted":True}, {"read_only":True}, {"removable":True},
                        {"has_holders":True}, {"transport":"usb"}, {"disk_filesystem":"ext4"}):
            self.assertFalse(target.eligible({**disk, **changes}))
        physical={**disk,"path":"/dev/nvme0n1","transport":"nvme","serial":"SERIAL","major_minor":"259:0","partition_table":"gpt","partitions":[{"path":"/dev/nvme0n1p1"}]}
        self.assertTrue(target.eligible(physical))
        self.assertTrue(target.eligible({**physical,"path":"/dev/sda","transport":"sata"}))
        self.assertFalse(target.eligible({**physical,"serial":""}))
        self.assertNotEqual(target.fingerprint(physical),target.fingerprint({**physical,"serial":"other"}))
        with patch.object(target,"live_allowed",return_value=False):
            with self.assertRaises(ValueError):
                target.validate_target("/dev/vda", disk["size_bytes"])

    def test_part117_map_and_application_catalog(self):
        import elvora_regions as regions
        import elvora_extra_apps as extras
        world=regions.world()
        self.assertGreaterEqual(len(world),170)
        self.assertEqual(regions.country_at(world,52.23,21.01),"PL")
        self.assertEqual(extras.validate(["vlc","vscode"]),["vlc","vscode"])
        self.assertEqual(len(extras.APPS),15)
        for bad in (["vlc","vlc"],["--help"],["not-a-package"],"vlc"):
            with self.assertRaises(ValueError):
                extras.validate(bad)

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

    def test_partition_plan(self):
        system = model.sample_snapshot()
        disk = system["disks"][0]
        with self.assertRaises(ValueError):
            model.disk_plan(system, disk["path"])
        plan = model.disk_plan(system, disk["path"], confirmed=True)
        self.assertEqual(plan["partition_table"], "gpt")
        self.assertFalse(plan["execution_permitted"])
        self.assertFalse(plan["execution_performed"])
        self.assertEqual(sum(p["size_mib"] for p in plan["partitions"]) +
                         plan["reserved_mib"] + plan["unallocated_mib"], disk["size_bytes"] // model.MIB)
        manual = model.disk_plan(system, disk["path"], "manual", 20480, True)
        self.assertEqual(manual["partitions"][1]["size_mib"], 20480)
        self.assertGreater(manual["unallocated_mib"], 0)
        for size in (0, 1000000, True, 20480.5):
            with self.assertRaises(ValueError):
                model.disk_plan(system, disk["path"], "manual", size, True)

    def test_protected_targets(self):
        for key, value in (("read_only", True), ("mounted", True),
                           ("has_holders", True), ("removable", True),
                           ("transport", "usb"), ("size_bytes", 1024),
                           ("disk_filesystem", "ext4"), ("partition_table", "other")):
            system = model.sample_snapshot()
            system["disks"][0][key] = value
            with self.assertRaises(ValueError):
                model.disk_plan(system, "/dev/vda", confirmed=True)
        for key, value in (("disk_error", "Failed"), ("firmware", "bios-or-unknown")):
            system = model.sample_snapshot()
            system[key] = value
            with self.assertRaises(ValueError):
                model.disk_plan(system, "/dev/vda", confirmed=True)
        with self.assertRaises(ValueError):
            model.disk_plan(model.sample_snapshot(), "/dev/missing", confirmed=True)

    def test_partition_inventory(self):
        disks = model.disk_inventory({"blockdevices": [
            {"type": "disk", "path": "/dev/vda", "size": 64 * 1024**3, "pttype": "gpt",
             "children": [{"type": "part", "path": "/dev/vda1", "size": 1024**3,
                           "fstype": "vfat", "parttype": "c12a7328-f81f-11d2-ba4b-00a0c93ec93b"},
                          {"type": "part", "path": "/dev/vda2", "size": 20*1024**3,
                           "fstype": "ntfs", "children": [{"type": "crypt"}]}]}
        ]})
        self.assertEqual(disks[0]["partition_table"], "gpt")
        self.assertTrue(disks[0]["has_holders"])
        self.assertEqual(model.os_hint(disks[0]["partitions"][0]), "EFI System Partition")
        self.assertIn("Possible Windows", model.os_hint(disks[0]["partitions"][1]))

    def test_firefox_packaging(self):
        image = (ROOT / "build/ubuntu-live.sh").read_text()
        browser = (ROOT / "build/install-firefox.sh").read_text()
        self.assertIn("part=140", image)
        self.assertIn("bash build/install-firefox.sh", image)
        self.assertIn("x-scheme-handler/https=firefox.desktop;", image)
        self.assertNotIn("epiphany-browser", image)
        self.assertIn("Signed-By:", browser)
        self.assertIn("35BAA0B33E9EB396F59CA838C0BA5CE6DC6315A3", browser)
        self.assertFalse((ROOT / "image/ubuntu/internet").exists())

    def test_encrypted_preview(self):
        system = model.sample_snapshot()
        with self.assertRaises(ValueError):
            model.disk_plan(system, "/dev/vda", confirmed=True, encrypted=True)
        plan = model.disk_plan(system, "/dev/vda", confirmed=True, encrypted=True, recovery_ack=True)
        self.assertEqual(plan["partitions"][1]["container"], "LUKS2")
        self.assertTrue(plan["encryption"]["header_backup_required"])
        self.assertTrue(plan["encryption"]["tpm_hardware_ready"])
        self.assertFalse(plan["encryption"]["tpm_auto_unlock"])
        self.assertFalse(plan["encryption"]["recovery_saved"])
        self.assertFalse(plan["execution_permitted"])

    def test_recovery_serial_secret_not_logged(self):
        boot = runpy.run_path(str(ROOT / "tests/encrypted-boot-serial.py"))["boot"]
        key = b"a" * 64
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            (directory / "key").write_bytes(key)
            received = []
            class GuestSocket:
                chunks = [b"Please unlock disk elvora-root: ",
                          key + b"\nELVORA_INSTALLED_ENCRYPTED_ROOT_OK\n"]
                def settimeout(self, _): pass
                def connect(self, _): pass
                def sendall(self, value): received.append(value)
                def recv(self, _): return self.chunks.pop(0)
                def close(self): pass
            with patch.object(socket, "socket", return_value=GuestSocket()):
                boot(str(directory / "sock"), str(directory / "key"), str(directory / "log"), timeout=3)
            self.assertEqual(received, [key + b"\r"])
            self.assertNotIn(key, (directory / "log").read_bytes())

    def test_account_identity_and_password(self):
        import elvora_account as account
        plan = account.preview("Gabriel Tester", "tester", "elvora-pc", "example-password", "example-password")
        self.assertEqual(plan["username"], "tester")
        self.assertEqual(plan["role"], "administrator")
        self.assertFalse(plan["automatic_login"])
        self.assertNotIn("example-password", json.dumps(plan))
        for name in ("root", "sudo", "systemd-test", "-bad", "a:b", "Bad"):
            with self.assertRaises(ValueError):
                account.identity("Test", name, "elvora-pc")
        for host in ("-bad", "bad-", "a.b", "localhost"):
            with self.assertRaises(ValueError):
                account.identity("Test", "tester", host)
        with self.assertRaises(ValueError):
            account.preview("Test", "tester", "elvora-pc", "example-password", "different-password")

    def test_private_account_spec(self):
        import elvora_account as account
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "account.json"
            path.write_text(json.dumps({"full_name":"Test", "username":"tester", "hostname":"elvora-pc", "password":"example-password"}))
            path.chmod(0o644)
            with self.assertRaises(ValueError):
                account.read_spec(path)
            path.chmod(0o600)
            result, password = account.read_spec(path)
            self.assertEqual(result["username"], "tester")
            self.assertEqual(password, "example-password")
            link = Path(tmp) / "link"
            link.symlink_to(path)
            with self.assertRaises(OSError):
                account.read_spec(link)

    def test_vm_engine_integration(self):
        engine = (ROOT / "image/ubuntu/installer/elvora-install-image").read_text()
        self.assertIn("--create-new-image", engine)
        self.assertIn('sfdisk "${sfdisk_args[@]}" "$disk"', engine)
        self.assertIn('losetup --find --show --partscan "$disk"', engine)
        self.assertIn('ln -T -- "$disk" "$output"', engine)
        self.assertIn("ELVORA_INSTALLED_ROOT_OK", engine)
        self.assertIn("ELVORA_INSTALLED_ENCRYPTED_ROOT_OK", engine)
        self.assertIn("ELVORA_INSTALLED_ACCOUNT_BOOT_OK", engine)
        self.assertIn("--account-spec", engine)
        self.assertIn("cryptsetup luksHeaderBackup", engine)
        self.assertIn("update-initramfs -u", engine)
        image = (ROOT / "build/install-installer.sh").read_text()
        self.assertIn("elvora-install-image", image)

    def test_integration(self):
        image = (ROOT / "build/ubuntu-live.sh").read_text()
        self.assertIn("bash build/install-installer.sh", image)
        self.assertIn("elvora-installer --self-test", image)
        self.assertLess(image.index("elvora-installer --self-test"), image.index("apt-get purge -y xvfb xauth"))
        desktop = (ROOT / "image/ubuntu/installer/org.elvora.Installer.desktop").read_text()
        self.assertIn("Exec=elvora-installer", desktop)
        self.assertIn("Icon=system-software-install", desktop)
        self.assertIn("Name=Elvora Installer", desktop)

if __name__ == "__main__":
    unittest.main()
