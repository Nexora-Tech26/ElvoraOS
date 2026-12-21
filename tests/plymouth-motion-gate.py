#!/usr/bin/env python3
"""Check original throbber frames and installed normal/safe boot policy."""
import runpy
import struct
import unittest
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
motion = runpy.run_path(str(ROOT / "build/generate-plymouth-frames.py"))

class MotionGate(unittest.TestCase):
    def test_frame_shape(self):
        image = motion["frame"](0)
        self.assertEqual(image[:8], b"\x89PNG\r\n\x1a\n")
        self.assertEqual(struct.unpack(">II", image[16:24]), (96,96))
        self.assertEqual(image[24:26], b"\x08\x06")
        size = struct.unpack(">I", image[33:37])[0]
        self.assertEqual(image[37:41], b"IDAT")
        raw = zlib.decompress(image[41:41+size])
        stride = 1+96*4
        self.assertEqual(len(raw), stride*96)
        self.assertTrue(all(raw[y*stride] == 0 for y in range(96)))
        alpha = [raw[y*stride+4+x*4] for y in range(96) for x in range(96)]
        self.assertIn(0, alpha)
        self.assertGreater(max(alpha), 200)

    def test_motion_and_size(self):
        frame = motion["frame"]
        self.assertEqual(motion["FRAMES"], 32)
        self.assertNotEqual(frame(0), frame(16))
        self.assertEqual(frame(0), frame(0))
        self.assertLess(len(frame(0))*32, 500_000)

    def test_boot_policy(self):
        engine = (ROOT / "image/ubuntu/installer/elvora-install-image").read_text()
        self.assertIn('boot_extra=" quiet splash"', engine)
        self.assertIn('safe_extra=" nomodeset plymouth.enable=0"', engine)
        self.assertIn('loader/entries/elvora-safe.conf', engine)
        self.assertIn('cryptopts=target=elvora-root,source=UUID=$luks_uuid,luks$safe_extra', engine)
        self.assertIn('plymouth.enable=0', engine)

    def test_packaging(self):
        build = (ROOT / "build/install-plymouth.sh").read_text()
        self.assertIn("generate-plymouth-frames.py", build)
        self.assertIn('throbber-0032.png', build)
        self.assertIn('spinner/"*.png', build)
        trim = (ROOT / "build/trim-iso.sh").read_text()
        self.assertIn('throbber-0032.png', trim)
        self.assertIn('plymouth-final-initramfs-files.txt', trim)

if __name__ == "__main__":
    unittest.main()
