#!/usr/bin/env python3
"""Check greeter isolation, native authentication preservation and driver trust policy."""
import configparser
import json
import runpy
import unittest
from pathlib import Path
from types import SimpleNamespace as Record

ROOT = Path(__file__).resolve().parents[1]
drivers = runpy.run_path(str(ROOT / "image/ubuntu/app-suite/elvora_drivers.py"))
GREETER = ROOT / "image/ubuntu/extensions/elvora-greeter@nexora-tech26"

class Gate(unittest.TestCase):
    def test_only_gdm(self):
        meta = json.loads((GREETER / "metadata.json").read_text())
        self.assertEqual(meta["session-modes"], ["gdm"])
        self.assertEqual(meta["shell-version"], ["50"])
        conf = configparser.ConfigParser()
        conf.read(ROOT / "image/ubuntu/gdm/90-elvora")
        self.assertEqual(conf["org/gnome/shell"]["enabled-extensions"],
                         "['elvora-greeter@nexora-tech26']")
        script = (GREETER / "extension.js").read_text()
        self.assertIn("Main.sessionMode.isGreeter", script)
        self.assertIn("affectsInputRegion: false", script)
        self.assertIn("monitor.height < 720", script)
        self.assertIn("removeChrome", script)
        self.assertIn("GLib.source_remove", script)
        self.assertNotIn("spawn", script)
        self.assertNotIn("Gdm.Client", script)

    def test_actual_status_sources(self):
        script = (GREETER / "extension.js").read_text()
        for key in ("GLib.DateTime.new_now_local()", "org.freedesktop.UPower.Device",
                    "org.freedesktop.NetworkManager", "PrimaryConnectionType", "IsPresent",
                    "Percentage", "g-properties-changed"):
            self.assertIn(key, script)

    def test_recommended_filter(self):
        output = """driver : nvidia-driver-580 - distro non-free recommended
driver : nvidia-driver-570 - distro non-free
driver : unsigned-driver - third-party non-free recommended
driver : ;rm - distro recommended
driver : fake-recommended - distro recommendedly
"""
        self.assertEqual(drivers["recommended_packages"](output), ["nvidia-driver-580"])

    def test_trust_selection(self):
        trusted = Record(trusted=True, origin="Ubuntu", archive="resolute-updates",
                         component="restricted", site="archive.ubuntu.com")
        ppa = Record(trusted=True, origin="LP-PPA-other", archive="resolute",
                     component="main", site="ppa.launchpad.net")
        untrusted = Record(trusted=False, origin="Ubuntu", archive="resolute", component="main", site="example.invalid")
        local = Record(trusted=False, origin="", archive="now", component="", site="")
        cache = {
            "nvidia-driver-580": Record(candidate=Record(version="1", origins=[trusted, local])),
            "nvidia-driver-570": Record(candidate=Record(version="2", origins=[trusted, ppa])),
            "bcmwl-kernel-source": Record(candidate=Record(version="3", origins=[untrusted])),
            "fake": Record(candidate=None),
        }
        output = "\n".join(f"driver : {name} - distro non-free recommended" for name in cache)
        self.assertEqual(drivers["select"](output, cache), [{"package":"nvidia-driver-580","version":"1"}])

    def test_packaging(self):
        build = (ROOT / "build/ubuntu-live.sh").read_text()
        self.assertIn('bash build/install-gdm-theme.sh "$root" "$out"', build)
        self.assertIn('dconf-cli', build)
        install = (ROOT / "build/install-gdm-theme.sh").read_text()
        self.assertIn('DCONF_PROFILE=gdm', install)
        self.assertIn('dconf update', install)
        driver_install = (ROOT / "build/install-app-suite.sh").read_text()
        self.assertIn('python3-apt', driver_install)
        self.assertIn('elvora-hardware-scan.desktop', driver_install)
        scan = (ROOT / "image/ubuntu/app-suite/elvora-hardware-scan").read_text()
        self.assertIn("elvora_oobe.installed_user()", scan)
        self.assertIn("elvora_drivers.discover()", scan)

if __name__ == "__main__":
    unittest.main()
