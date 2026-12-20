#!/usr/bin/env python3
"""Feed a disposable recovery key only to the VM's serial unlock prompt."""
import re
import socket
import sys
import time
from pathlib import Path

def boot(socket_path, key_path, log_path, timeout=600, require_account=False, require_oobe=False):
    key = Path(key_path).read_bytes()
    if not re.fullmatch(rb"[0-9a-f]{64}", key):
        raise ValueError("Invalid generated recovery key")
    deadline = time.monotonic() + timeout
    stream = socket.socket(socket.AF_UNIX)
    stream.settimeout(1)
    captured = bytearray()
    safe_prefix = None
    sent = False
    success = False
    try:
        while True:
            try:
                stream.connect(socket_path)
                break
            except (FileNotFoundError, ConnectionRefusedError):
                if time.monotonic() >= deadline:
                    raise TimeoutError("VM serial socket unavailable")
                time.sleep(0.2)
        while time.monotonic() < deadline:
            try:
                chunk = stream.recv(4096)
            except TimeoutError:
                continue
            if not chunk:
                break
            captured.extend(chunk)
            if len(captured) > 4 * 1024 * 1024:
                raise RuntimeError("Serial log exceeded safety limit")
            if not sent and re.search(rb"(please unlock disk|enter passphrase|please enter passphrase|unlock passphrase)[^\r\n]{0,250}:", captured, re.I):
                safe_prefix = bytes(captured)
                stream.sendall(key + b"\r")
                sent = True
            if sent and b"ELVORA_INSTALLED_ENCRYPTED_ROOT_OK" in captured and (not require_account or b"ELVORA_INSTALLED_ACCOUNT_BOOT_OK" in captured) and (not require_oobe or b"ELVORA_INSTALLED_OOBE_READY" in captured):
                success = True
                break
    finally:
        stream.close()
        # Do not publish any guest output following secret entry, even partial echo.
        public = bytes(captured) if safe_prefix is None else safe_prefix + b"\n[post-unlock serial omitted]\n"
        if success:
            public += b"ELVORA_INSTALLED_ENCRYPTED_ROOT_OK\n"
            if require_account:
                public += b"ELVORA_INSTALLED_ACCOUNT_BOOT_OK\n"
            if require_oobe:
                public += b"ELVORA_INSTALLED_OOBE_READY\n"
        Path(log_path).write_bytes(public.replace(key, b"[REDACTED]"))
    if not success:
        raise RuntimeError("Encrypted installed root boot did not reach its marker")

if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("Usage: encrypted-boot-serial.py SOCKET RECOVERY_FILE SERIAL_LOG")
    boot(*sys.argv[1:], require_account=True, require_oobe=True)
