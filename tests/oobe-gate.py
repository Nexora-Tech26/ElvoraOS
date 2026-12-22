#!/usr/bin/env python3
"""Offline regression checks for first-login setup."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "image/ubuntu/oobe"))
import elvora_oobe as model

class OobeGate(unittest.TestCase):
    def test_only_installed_account(self):
        with tempfile.TemporaryDirectory() as tmp:
            marker = Path(tmp) / "account"
            with patch.object(model.pwd, "getpwuid", return_value=SimpleNamespace(pw_name="vmtester")):
                self.assertFalse(model.installed_user(marker, 1000))
                marker.write_text("vmtester\n")
                self.assertTrue(model.installed_user(marker, 1000))
                self.assertFalse(model.installed_user(marker, 0))
                self.assertFalse(model.installed_user(marker, 65534))
                marker.write_text("someone-else\n")
                self.assertFalse(model.installed_user(marker, 1000))

    def test_completion_and_permissions(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "elvora/oobe.json"
            self.assertFalse(model.completed(path))
            model.save_completion(path)
            self.assertTrue(model.completed(path))
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertEqual(json.loads(path.read_text()), {"version":1,"completed":True})
            path.write_text('{"version":2,"completed":true}')
            self.assertFalse(model.completed(path))
            path.write_text("broken")
            self.assertFalse(model.completed(path))

    def test_preferences(self):
        rows = model.plan("light", False, True, False)
        self.assertEqual(rows[0], ("org.gnome.desktop.interface", "color-scheme", "s", "prefer-light"))
        self.assertEqual([row[3] for row in rows[1:]], [True, False, False])
        self.assertEqual(model.plan("dark", False, False, True)[0][3], "prefer-dark")
        for args in (("bad", False, False, True), ("dark", 1, False, True)):
            with self.assertRaises(ValueError):
                model.plan(*args)

    def test_state_home(self):
        with patch.dict(model.os.environ, {"XDG_STATE_HOME": "/tmp/test-state"}):
            self.assertEqual(model.state_path(), Path("/tmp/test-state/elvora/oobe.json"))

    def test_image_integration(self):
        build = (ROOT / "build/ubuntu-live.sh").read_text()
        self.assertIn('part=112', build)
        self.assertIn('bash build/install-oobe.sh "$root"', build)
        self.assertLess(build.index("elvora-welcome --self-test"), build.index("apt-get purge -y xvfb xauth"))
        desktop = (ROOT / "image/ubuntu/oobe/elvora-first-login.desktop").read_text()
        self.assertIn("Exec=/usr/local/bin/elvora-welcome\n", desktop)
        self.assertIn("OnlyShowIn=GNOME;", desktop)
        engine = (ROOT / "image/ubuntu/installer/elvora-install-image").read_text()
        self.assertIn("ELVORA_INSTALLED_OOBE_READY", engine)
        self.assertIn('runuser -u "$name"', engine)
        for test in ("install-image-smoke.sh", "encrypted-boot-serial.py"):
            self.assertIn("ELVORA_INSTALLED_OOBE_READY", (ROOT / "tests" / test).read_text())

if __name__ == "__main__":
    unittest.main()
