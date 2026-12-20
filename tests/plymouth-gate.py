#!/usr/bin/env python3
"""Check boot branding, diagnostic fallback and initramfs integration."""
import configparser
import runpy
import subprocess
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
THEME = REPO / "image/ubuntu/boot/plymouth"


class PlymouthGate(unittest.TestCase):
    def test_theme(self):
        conf = configparser.ConfigParser()
        conf.read(THEME / "elvora.plymouth")
        self.assertEqual(conf["Plymouth Theme"]["ModuleName"], "two-step")
        self.assertEqual(conf["two-step"]["ImageDir"], "/usr/share/plymouth/themes/elvora")
        self.assertEqual(conf["boot-up"]["UseFirmwareBackground"], "false")
        self.assertEqual(conf["boot-up"]["SuppressMessages"], "false")
        daemon = configparser.ConfigParser()
        daemon.read(THEME / "plymouthd.conf")
        self.assertEqual(daemon["Daemon"]["Theme"], "elvora")

    def test_brand(self):
        ns = "{http://www.w3.org/2000/svg}"
        logo = ET.parse(THEME / "watermark.svg").getroot()
        existing = ET.parse(REPO / "image/ubuntu/elvora-menu-symbolic.svg").getroot()
        self.assertEqual(logo.find(f"{ns}path").get("d"), existing.find(f"{ns}path").get("d"))
        self.assertEqual(logo.get("viewBox"), existing.get("viewBox"))

    def test_boot_modes(self):
        config = runpy.run_path(str(REPO / "build/stage-efi.py"))
        normal = config["DEFAULT_OPTIONS"].split()
        safe = config["SAFE_OPTIONS"].split()
        self.assertIn("quiet", normal)
        self.assertIn("splash", normal)
        self.assertNotIn("splash", safe)
        self.assertNotIn("quiet", safe)
        self.assertIn("nomodeset", safe)
        self.assertIn("plymouth.enable=0", safe)
        self.assertEqual([x for x in normal if x.startswith("console=")][-1], "console=tty0")
        bios = (REPO / "build/make-hybrid-iso.sh").read_text()
        self.assertIn(config["DEFAULT_OPTIONS"], bios)
        self.assertIn(config["SAFE_OPTIONS"], bios)

    def test_build_integration(self):
        build = (REPO / "build/ubuntu-live.sh").read_text()
        self.assertIn("plymouth-theme-spinner", build)
        self.assertLess(build.index("bash build/install-plymouth.sh"), build.index('sudo cp "$root/boot/initrd'))
        install = (REPO / "build/install-plymouth.sh").read_text()
        self.assertIn("update-initramfs -u -k all", install)
        self.assertIn("lsinitramfs", install)
        self.assertIn("two-step", install)
        marker = REPO / "image/ubuntu/boot/elvora-init-bottom"
        subprocess.run(["sh", "-n", str(marker)], check=True)
        self.assertEqual(subprocess.check_output(["sh", str(marker), "prereqs"]).strip(), b"")
        self.assertIn("ELVORA_LIVE_ROOT_OK", marker.read_text())
        self.assertIn("ELVORA_LIVE_ROOT_OK", (REPO / "tests/boot-iso-smoke.sh").read_text())


if __name__ == "__main__":
    unittest.main()
