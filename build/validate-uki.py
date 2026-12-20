#!/usr/bin/env python3
"""Verify UKI payload content independently of PE signature verification."""
import argparse
import hashlib
import shutil
import struct
from pathlib import Path


def sections(path):
    size = path.stat().st_size
    with path.open("rb") as f:
        header = f.read(64)
        if len(header) != 64 or header[:2] != b"MZ":
            raise ValueError("Invalid DOS header")
        f.seek(struct.unpack_from("<I", header, 60)[0])
        pe = f.read(24)
        if len(pe) != 24 or pe[:4] != b"PE\0\0":
            raise ValueError("Invalid PE header")
        count, = struct.unpack_from("<H", pe, 6)
        optional_size, = struct.unpack_from("<H", pe, 20)
        if not 1 <= count <= 96:
            raise ValueError("Invalid section count")
        f.seek(optional_size, 1)
        result = {}
        for _ in range(count):
            entry = f.read(40)
            if len(entry) != 40:
                raise ValueError("Truncated section table")
            name = entry[:8].rstrip(b"\0").decode("ascii")
            virtual, _, raw, offset = struct.unpack_from("<IIII", entry, 8)
            if name in result or (raw and (not offset or offset + raw > size)):
                raise ValueError("Invalid or duplicate section")
            result[name] = (offset, raw, virtual)
    return result


def digest_region(path, offset, length):
    hash_ = hashlib.sha256()
    with path.open("rb") as f:
        f.seek(offset)
        while length:
            data = f.read(min(length, 1024 * 1024))
            if not data:
                raise ValueError("Truncated payload")
            hash_.update(data)
            length -= len(data)
    return hash_.digest()


def verify_payload(uki, kernel, initrd, cmdline):
    info = sections(uki)
    for name, source in ((".linux", kernel), (".initrd", initrd)):
        offset, raw, virtual = info[name]
        length = source.stat().st_size
        if not length or raw < length or virtual != length:
            raise ValueError(f"{name}: invalid payload size")
        if digest_region(uki, offset, length) != digest_region(source, 0, length):
            raise ValueError(f"{name}: payload mismatch")
    offset, raw, virtual = info[".cmdline"]
    if not 0 < virtual <= raw or raw > 65536 or ".osrel" not in info:
        raise ValueError("Invalid UKI metadata")
    with uki.open("rb") as f:
        f.seek(offset)
        if f.read(virtual).rstrip(b"\0") != cmdline.encode():
            raise ValueError("Embedded command line mismatch")
    return info


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--uki", required=True, type=Path)
    p.add_argument("--kernel", required=True, type=Path)
    p.add_argument("--initrd", required=True, type=Path)
    p.add_argument("--cmdline", required=True)
    p.add_argument("--tamper-copy", type=Path)
    a = p.parse_args()
    info = verify_payload(a.uki, a.kernel, a.initrd, a.cmdline)
    if a.tamper_copy:
        # Flip one byte in the signed command-line section for a negative test.
        shutil.copyfile(a.uki, a.tamper_copy)
        with a.tamper_copy.open("r+b") as f:
            f.seek(info[".cmdline"][0])
            old = f.read(1)
            f.seek(-1, 1)
            f.write(bytes([old[0] ^ 1]))
    print("ELVORA_UKI_PAYLOAD_OK")
