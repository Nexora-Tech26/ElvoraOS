#!/usr/bin/env python3
"""Authenticate to a disposable installed QEMU guest; publish only fixed markers."""
import argparse
import json
import re
import socket
import time
from pathlib import Path

UNLOCK = re.compile(rb"(please unlock disk|enter passphrase|please enter passphrase|unlock passphrase)[^\r\n]{0,250}:", re.I)
LOGIN = re.compile(rb"elvora-vm login:\s*", re.I)
PASSWORD = re.compile(rb"Password:\s*", re.I)
SHELL = re.compile(rb"vmtester@elvora-vm:[^\r\n]{0,180}\$\s")
ANSI = re.compile(rb"\x1b\[[0-?]*[ -/]*[@-~]")
SUCCESS = b"ELVORA_VM_LOGIN_OK"
# Send a short command to prevent long line editing/serial wrap ambiguity.
# Its output markers are not present in the echoed command.
COMMAND = b'/usr/local/libexec/elvora/installed-user-check'
CHECK_FAILURE = re.compile(rb"(?:^|[\r\n])ELVORA_VM_CHECK_FAILED=(identity|uid|home|groups|oobe)[\r\n]")

def authenticate(socket_path, spec_path, log_path, recovery_path=None, timeout=600):
    spec = json.loads(Path(spec_path).read_text())
    if spec.get("username") != "vmtester" or spec.get("hostname") != "elvora-vm":
        raise ValueError("Unexpected disposable test account")
    password = spec["password"].encode("ascii")
    if not re.fullmatch(rb"[0-9a-f]{48}", password):
        raise ValueError("Unexpected generated test password")
    recovery = Path(recovery_path).read_bytes() if recovery_path else None
    if recovery is not None and not re.fullmatch(rb"[0-9a-f]{64}", recovery):
        raise ValueError("Unexpected generated recovery key")
    root_marker = b"ELVORA_INSTALLED_ENCRYPTED_ROOT_OK" if recovery else b"ELVORA_INSTALLED_ROOT_OK"
    required = (root_marker, b"ELVORA_INSTALLED_ACCOUNT_BOOT_OK", b"ELVORA_INSTALLED_OOBE_READY", b"ELVORA_INSTALLED_GDM_CONFIG_OK")
    markers = set()
    stage = "unlock" if recovery else "login"
    deadline = time.monotonic() + timeout
    stream = socket.socket(socket.AF_UNIX)
    stream.settimeout(1)
    captured = bytearray()
    window = bytearray()
    success = False
    try:
        while True:
            try:
                stream.connect(socket_path)
                break
            except (FileNotFoundError, ConnectionRefusedError):
                if time.monotonic() >= deadline:
                    raise TimeoutError("VM serial socket unavailable")
                time.sleep(.2)
        while time.monotonic() < deadline:
            try:
                chunk = stream.recv(4096)
            except TimeoutError:
                continue
            if not chunk:
                break
            captured.extend(chunk)
            window.extend(chunk)
            if len(captured) > 4 * 1024 * 1024:
                raise RuntimeError("VM serial output exceeded safety limit")
            for marker in required:
                if marker in captured:
                    markers.add(marker)
            view = ANSI.sub(b"", bytes(window))
            if stage == "unlock" and UNLOCK.search(view):
                stream.sendall(recovery + b"\r")
                window.clear()
                stage = "login"
            elif stage == "login" and LOGIN.search(view):
                stream.sendall(b"vmtester\r")
                window.clear()
                stage = "password"
            elif stage == "password" and PASSWORD.search(view):
                stream.sendall(password + b"\r")
                window.clear()
                stage = "shell"
            elif stage == "shell" and SHELL.search(view):
                stream.sendall(COMMAND + b"\r")
                window.clear()
                stage = "verify"
            elif stage == "verify" and (failure := CHECK_FAILURE.search(view)):
                stage = "check-" + failure.group(1).decode("ascii")
                break
            elif stage == "verify" and re.search(rb"(?:^|[\r\n])" + SUCCESS + rb"[\r\n]", view):
                stage = "verified"
            if stage == "verified" and all(marker in markers for marker in required):
                success = True
                break
    finally:
        stream.close()
        # Never publish raw serial output, even on failure. Partial password
        # echoes and recovery material cannot escape to artifacts.
        public = [marker.decode() for marker in required if marker in markers]
        public.append(SUCCESS.decode() if success else "ELVORA_VM_LOGIN_INCOMPLETE stage=" + stage)
        Path(log_path).write_text("\n".join(public) + "\n")
    if not success:
        raise RuntimeError("Installed guest login verification failed at " + stage)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("socket")
    parser.add_argument("account")
    parser.add_argument("log")
    parser.add_argument("--recovery")
    args = parser.parse_args()
    authenticate(args.socket, args.account, args.log, args.recovery)
