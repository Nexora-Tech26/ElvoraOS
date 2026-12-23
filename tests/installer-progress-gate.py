#!/usr/bin/env python3
"""Verify the safe progress protocol and guard source/compiled defaults."""
import configparser
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "image/ubuntu/installer"))
import elvora_install_progress as progress

class ProgressGate(unittest.TestCase):
    def test_completed_variants(self):
        for encrypted in (True, False):
            p = progress.parse(progress.demo(encrypted))
            self.assertEqual(p.state, "success")
            self.assertEqual(p.fraction, 1)
            self.assertEqual("luks2" in p.seen, encrypted)

    def test_error_and_noise(self):
        p = progress.parse(["ELVORA_INSTALL_PHASE=validate",
                            "untrusted password-like text",
                            "ELVORA_INSTALL_PHASE=extract",
                            "ELVORA_INSTALL_FAILED=extract",
                            "ELVORA_INSTALL_IMAGE_OK"])
        self.assertEqual(p.state, "failed")
        self.assertEqual(p.phase, "extract")
        self.assertNotIn("password-like", repr(p))
        self.assertLess(p.fraction, 1)
        self.assertEqual(progress.parse(["ELVORA_INSTALL_IMAGE_OK"]).state, "waiting")

    def test_monotonic_and_terminal(self):
        p = progress.parse(["ELVORA_INSTALL_PHASE=extract",
                            "ELVORA_INSTALL_PHASE=partition",
                            "ELVORA_INSTALL_PHASE=invalid",
                            "ELVORA_INSTALL_PHASE=finalize",
                            "ELVORA_INSTALL_IMAGE_OK",
                            "ELVORA_INSTALL_FAILED=finalize"])
        self.assertEqual(p.seen, ("extract", "finalize"))
        self.assertEqual(p.state, "success")

    def test_log_bounds_and_partial(self):
        with tempfile.TemporaryDirectory() as tmp:
            log = Path(tmp) / "progress.log"
            log.write_text("ELVORA_INSTALL_PHASE=finalize\nELVORA_INSTALL_IMAGE_OK")
            self.assertEqual(progress.read_log(log).state, "running")
            with log.open("a") as out:
                out.write("\n")
            self.assertEqual(progress.read_log(log).state, "success")
            link = log.with_name("link")
            link.symlink_to(log)
            with self.assertRaises(OSError):
                progress.read_log(link)
            with log.open("wb") as out:
                out.truncate(progress.MAX_LOG + 1)
            with self.assertRaises(ValueError):
                progress.read_log(log)

    def test_invalid_engine_invocation(self):
        engine = ROOT / "image/ubuntu/installer/elvora-install-image"
        result = subprocess.run(["bash", str(engine), "--invalid"], capture_output=True, text=True)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(progress.parse(result.stdout.splitlines()).state, "failed")
        self.assertNotIn("ELVORA_INSTALL_IMAGE_OK", result.stdout)

    def test_actual_phase_markers(self):
        engine = (ROOT / "image/ubuntu/installer/elvora-install-image").read_text()
        for key in progress.INDEX:
            self.assertIn("phase " + key, engine)
        self.assertIn('report_exit "$rc"', engine)
        self.assertIn('ln -T -- "$disk" "$output"\nfi\npublished=1', engine)
        self.assertIn("if (( ! raw_vm )); then", engine)
        self.assertIn("ELVORA_INSTALL_FAILED=%s", engine)

    def test_openbar_and_taskbar_defaults(self):
        # Catch stale expected defaults at preflight, before expensive ISO build.
        import re
        gate = (ROOT / "tests/shell-extension-gate.py").read_text()
        override = configparser.ConfigParser()
        override.read(ROOT / "image/ubuntu/99_elvora_openbar.gschema.override")
        for key, value in re.findall(r'assert bar\.get_double\("([^"]+)"\) == ([0-9.]+)', gate):
            self.assertEqual(float(override["org.gnome.shell.extensions.openbar"][key]), float(value), key)
        schema = ET.parse(ROOT / "image/ubuntu/extensions/elvora-launcher@nexora-tech26/schemas/org.gnome.shell.extensions.elvora-taskbar.gschema.xml")
        for key in ("icon-size", "icon-spacing", "island-spacing", "corner-radius", "opacity", "blur-strength"):
            actual = int(schema.find(f".//key[@name='{key}']/default").text)
            expected = int(re.search(r'\("' + key + r'", (\d+)\)', gate).group(1))
            self.assertEqual(actual, expected, key)

if __name__ == "__main__":
    unittest.main()
