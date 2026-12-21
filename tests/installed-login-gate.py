#!/usr/bin/env python3
"""Exercise the VM console authentication protocol without using real credentials."""
import json
import runpy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
serial = runpy.run_path(str(ROOT / "tests/installed-login-serial.py"))
authenticate = serial["authenticate"]
socket = serial["socket"]

class Guest:
    def __init__(self, chunks):
        self.chunks = iter(chunks)
        self.sent = []
    def settimeout(self, _): pass
    def connect(self, _): pass
    def sendall(self, value): self.sent.append(value)
    def recv(self, _): return next(self.chunks, b"")
    def close(self): pass

class LoginGate(unittest.TestCase):
    def exercise(self, encrypted, successful=True):
        password = b"b" * 48
        recovery = b"a" * 64
        root = b"ELVORA_INSTALLED_ENCRYPTED_ROOT_OK" if encrypted else b"ELVORA_INSTALLED_ROOT_OK"
        chunks = [b"Please unlock disk elvora-root: "] if encrypted else []
        chunks += [root + b"\r\nELVORA_INSTALLED_ACCOUNT_BOOT_OK\r\n",
                   b"ELVORA_INSTALLED_OOBE_READY\r\nELVORA_INSTALLED_GDM_CONFIG_OK\r\nelvora-vm log",
                   b"in: ", b"vmtester\r\nPass", b"word: "]
        if successful:
            chunks += [password[:8] + b"\r\n\x1b[32mvmtester@elvora-vm:~\x1b[0m$ ",
                       serial["COMMAND"] + b"\r\nELVORA_VM_LOGIN_OK\r\n"]
        else:
            chunks += [b"Login incorrect\r\nelvora-vm login: " + password[:8]]
        guest = Guest(chunks)
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            spec = directory / "account.json"
            key = directory / "recovery"
            log = directory / "log"
            spec.write_text(json.dumps({"username":"vmtester","hostname":"elvora-vm","password":password.decode()}))
            key.write_bytes(recovery)
            with patch.object(socket, "socket", return_value=guest):
                if successful:
                    authenticate("fake", spec, log, key if encrypted else None)
                else:
                    with self.assertRaises(RuntimeError):
                        authenticate("fake", spec, log, key if encrypted else None)
            public = log.read_bytes()
            self.assertNotIn(password[:8], public)
            self.assertNotIn(recovery[:8], public)
            self.assertEqual(b"ELVORA_VM_LOGIN_OK" in public, successful)
            self.assertIn(b"vmtester\r", guest.sent)
            self.assertIn(password+b"\r", guest.sent)
            self.assertEqual(recovery+b"\r" in guest.sent, encrypted)
            self.assertEqual(serial["COMMAND"]+b"\r" in guest.sent, successful)

    def test_plain_login(self): self.exercise(False)
    def test_encrypted_login(self): self.exercise(True)
    def test_failure_does_not_leak(self): self.exercise(True, False)
    def test_fixed_check_failure_is_reported_without_raw_output(self):
        chunks = [b"elvora-vm login: ", b"Password: ",
                  b"vmtester@elvora-vm:~$ ",
                  b"\r\nELVORA_VM_CHECK_FAILED=oobe\r\n"]
        guest = Guest(chunks)
        with tempfile.TemporaryDirectory() as tmp:
            spec = Path(tmp) / "account.json"
            log = Path(tmp) / "log"
            spec.write_text(json.dumps({"username":"vmtester","hostname":"elvora-vm","password":"b"*48}))
            with patch.object(socket, "socket", return_value=guest):
                with self.assertRaisesRegex(RuntimeError, "check-oobe"):
                    authenticate("fake", spec, log)
            self.assertIn("stage=check-oobe", log.read_text())
            self.assertNotIn("b"*8, log.read_text())

    def test_marker_not_in_echoed_input(self):
        self.assertNotIn(serial["SUCCESS"], serial["COMMAND"])
        self.assertIn(b"installed-user-check", serial["COMMAND"])
        helper = (ROOT / "image/ubuntu/material-expressive/installed-user-check").read_text()
        self.assertIn("--check-eligible", helper)
        self.assertIn('id -nG | grep -qw sudo', helper)
        self.assertIn('test -w "$HOME"', helper)
    def test_workflow_integration(self):
        smoke = (ROOT / "tests/install-image-smoke.sh").read_text()
        self.assertIn("installed-login-serial.py", smoke)
        self.assertIn("snapshot=on", smoke)
        self.assertIn("grep -Fx ELVORA_VM_LOGIN_OK", smoke)
        self.assertIn("--recovery", smoke)

if __name__ == "__main__":
    unittest.main()
