#!/usr/bin/env python3
"""Check that the future installer gets a safe non-destructive encryption policy."""
import runpy
import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch

REPO = Path(__file__).resolve().parents[1]
src = REPO / "image/ubuntu/encryption"
api = runpy.run_path(str(src / "elvora_encryption.py"))
UUID = "c368bc20-1832-4e98-8e45-b23e7a110f83"


class EncryptionGate(unittest.TestCase):
    def test_password_plan(self):
        plan = api["build_plan"](UUID)
        self.assertEqual(plan["format"], "LUKS2")
        self.assertEqual(plan["crypttab"], f"elvora-root UUID={UUID} none luks")
        self.assertTrue(plan["recovery_key_required"])
        self.assertTrue(plan["recovery_key_confirmation_required"])
        self.assertFalse(plan["execution_performed"])
        self.assertFalse(plan["tpm"]["enabled"])

    def test_tpm_requires_security(self):
        for secure, tpm in ((False, False), (True, False), (False, True)):
            with self.assertRaises(ValueError):
                api["build_plan"](UUID, tpm=True, secure_boot=secure, tpm2_detected=tpm)
        plan = api["build_plan"](UUID, tpm=True, secure_boot=True, tpm2_detected=True)
        self.assertEqual(plan["tpm"]["pcrs"], [7, 11])
        self.assertTrue(plan["tpm"]["initrd_phase_policy_required"])
        self.assertTrue(plan["passphrase_required_at_provisioning"])
        self.assertIn("tpm2-device=auto", plan["crypttab"])
        self.assertNotIn("headless", plan["crypttab"])

    def test_invalid_inputs(self):
        for invalid in ("not-a-uuid", "/dev/sda", "a\nroot"):
            with self.assertRaises(ValueError):
                api["build_plan"](invalid)
        for mapper in ("../root", "root\nother", "root tmp", "-root", ""):
            with self.assertRaises(ValueError):
                api["build_plan"](UUID, mapper)

    def test_read_only_status(self):
        with patch("shutil.which", return_value="/usr/bin/test"):
            result = api["status"]({"secure_boot": True, "tpm2_detected": True})
        self.assertTrue(result["tpm_policy_available"])
        self.assertFalse(result["automatic_root_unlock_configured"])
        self.assertFalse(result["execution_performed"])

    def test_isolated_smoke(self):
        script = src / "elvora-encryption-smoke"
        subprocess.run(["bash", "-n", str(script)], check=True)
        content = script.read_text()
        self.assertIn("systemd-detect-virt --vm", content)
        self.assertIn("opt/org.elvora/encryption-test/raw", content)
        self.assertIn('mktemp -d /run/elvora-encryption-smoke.', content)
        self.assertIn('losetup -n -O BACK-FILE', content)
        self.assertIn('--tpm2-pcrs=7+11', content)
        self.assertIn('headless=yes', content)
        self.assertIn('cmp "$work/data" "$work/readback"', content)
        self.assertIn('trap cleanup EXIT', content)
        smoke = (REPO / "tests/boot-iso-smoke.sh").read_text()
        self.assertIn('swtpm socket --tpm2', smoke)
        self.assertIn('ELVORA_ENCRYPTION_SMOKE_OK', smoke)


if __name__ == "__main__":
    unittest.main()
