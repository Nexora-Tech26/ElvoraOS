#!/usr/bin/env python3
import importlib.machinery
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/"image/ubuntu/material-expressive"
sys.path.insert(0,str(BASE))
import palette
loader=importlib.machinery.SourceFileLoader("palette_service",str(BASE/"elvora-palette"))
spec=importlib.util.spec_from_loader(loader.name,loader)
service=importlib.util.module_from_spec(spec)
loader.exec_module(service)

class Gate(unittest.TestCase):
    def test_seed(self):
        blue=[(20,40,230)]*40
        green=[(36,212,80)]*100
        neutral=[(128,128,128)]*130
        self.assertNotEqual(palette.wallpaper_seed(blue),palette.wallpaper_seed(green))
        self.assertEqual(palette.wallpaper_seed(green+neutral),palette.wallpaper_seed(green))
        self.assertIsNone(palette.wallpaper_seed([(1,2,3,0)]))
        with self.assertRaises(ValueError): palette.wallpaper_seed([(300,1,1)])
    def test_every_hue_contrast(self):
        for r in range(0,256,51):
            for g in range(0,256,51):
                for b in range(0,256,51):
                    seed=palette.hex_rgb((r,g,b))
                    for mode in ("light","dark"):
                        p=palette.tonal_palette(seed,mode)
                        self.assertEqual(set(p),set(palette.ROLES))
                        for a,c in palette.PAIRS:
                            self.assertGreaterEqual(palette.contrast(p[a],p[c]),4.5)
    def test_modes(self):
        p=palette.build_palette("#55AABB","dark")
        self.assertEqual(p["source"],"wallpaper")
        self.assertEqual(p["active"],p["palettes"]["dark"])
        self.assertNotEqual(p["palettes"]["dark"],p["palettes"]["light"])
        self.assertNotEqual(palette.build_palette("#FF0000","dark")["active"],p["active"])
        self.assertEqual(palette.build_palette(None,"light")["source"],"fallback")
        with self.assertRaises(ValueError): palette.build_palette("bad","dark")
    def test_local_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            f=Path(tmp)/"wall paper.png";f.write_bytes(b"sample")
            self.assertEqual(service.local_wallpaper(f.as_uri()),f)
            self.assertIsNone(service.local_wallpaper("https://example.com/image.png"))
            self.assertIsNone(service.local_wallpaper("file://remote/etc/passwd"))
            self.assertIsNone(service.local_wallpaper("file:///nonexistent"))
            self.assertIsNone(service.local_wallpaper(Path(tmp).as_uri()))
    def test_atomic_publish(self):
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)/"palette"
            p=palette.build_palette("#55AABB","light")
            service.publish(out,p)
            self.assertEqual(json.loads((out/"palette.json").read_text()),p)
            self.assertEqual((out/"palette.json").stat().st_mode & 0o777,0o600)
            self.assertIn("@define-color accent_color",(out/"gtk.css").read_text())
            self.assertIn(".elvora-expressive-panel",(out/"shell.css").read_text())
            before=(out/"palette.json").stat().st_mtime_ns
            service.publish(out,p)
            self.assertEqual((out/"palette.json").stat().st_mtime_ns,before)
            q=palette.build_palette("#BB55AA","dark")
            service.publish(out,q)
            self.assertEqual(json.loads((out/"palette.json").read_text()),q)
            self.assertFalse(list(out.glob(".palette-*")))
    def test_integration(self):
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        self.assertIn("elvora-palette --self-test",build)
        self.assertIn("autostart/elvora-palette.desktop",build)
        self.assertIn("palette-bridge.js",build)
        desktop=(BASE/"elvora-palette.desktop").read_text()
        self.assertIn("--watch",desktop)
        self.assertIn("OnlyShowIn=GNOME;",desktop)

if __name__=="__main__": unittest.main()
