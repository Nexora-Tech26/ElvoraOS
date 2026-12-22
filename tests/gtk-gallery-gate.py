#!/usr/bin/env python3
"""Contrast and reduced-motion gallery regression gate without a display."""
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
MATERIAL=ROOT/"image/ubuntu/material-expressive"

class Gate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        path=Path(cls.tmp.name)
        package=path/"elvora_material"
        shutil.copytree(MATERIAL/"python/elvora_material",package,ignore=shutil.ignore_patterns("__pycache__"))
        for name in ("gtk_model.py","palette.py"):shutil.copyfile(MATERIAL/name,package/name)
        sys.path.insert(0,str(path))
        from elvora_material import style,palette,gtk_model,feedback_model
        cls.style,cls.palette,cls.feedback=style,palette,feedback_model
        subprocess.run(["node",str(ROOT/"build/generate-components.mjs"),str(path)],check=True)
        cls.contract=gtk_model.load_contract(path/"components.json")
    @classmethod
    def tearDownClass(cls):
        sys.path.pop(0);cls.tmp.cleanup()

    def palettes(self):
        yield from self.contract["tokens"]["palette"].values()
        # Saturated, neutral and extreme wallpaper colors.
        for seed in ("#000000","#FFFFFF","#808080","#FF0000","#00FF00","#0000FF","#FFFF00","#00FFFF","#FF00FF","#9972C9","#004422","#F9A21C"):
            for mode in ("light","dark"):
                yield self.palette.tonal_palette(seed,mode)

    def test_contrast_matrix(self):
        for p in self.palettes():
            rows=self.style.contrast_report(p)
            self.assertEqual(len(rows),10)
            for name,bg,fg,minimum in rows:
                self.assertGreaterEqual(self.palette.contrast(bg,fg),minimum,name)
            self.assertEqual(rows[7][2],self.feedback.feedback_color(p))

    def test_css_matches_report(self):
        for p in self.palettes():
            css=self.style.widget_css(p)
            for i,(_,bg,fg,_) in enumerate(self.style.contrast_report(p)):
                selector=f".elvora-material .elvora-contrast-sample.pair-{i}"
                self.assertIn(f"{selector} {{ background-color: {bg}; color: {self.palette.readable(bg,fg)}; border-left: 6px solid {fg};",css)
                self.assertGreaterEqual(self.palette.contrast(bg,self.palette.readable(bg,fg)),4.5)

    def test_reduced_motion_matrix(self):
        for p in self.palettes():
            normal=self.style.widget_css(p,True)
            reduced=self.style.widget_css(p,False)
            self.assertIn("180ms",normal)
            self.assertNotRegex(reduced,r"\b[1-9]\d*(?:ms|s)\b")
            self.assertEqual(re.sub(r"transition: [^;]+;","transition: none;",normal),reduced)

    def test_bad_palette_rejected(self):
        p=dict(self.contract["tokens"]["palette"]["light"])
        p["text"]=p["surface"]
        with self.assertRaises(ValueError):self.style.contrast_report(p)

    def test_gallery_and_accessibility_backend(self):
        gallery=(MATERIAL/"elvora-components").read_text()
        for key in ("controls","layouts","feedback","appearance"):
            self.assertIn(f'add_page("{key}"',gallery)
        for token in ('preview_mode.set_selected','app.level.grab_focus()','app.progress.timer and not app.progress.tick','closed==["cancel"]','app.reduce_motion.set_active(True)'):
            self.assertIn(token,gallery)
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        line=next(line for line in build.splitlines() if "elvora-components --self-test" in line)
        self.assertIn("GTK_A11Y=test",line)
        self.assertNotIn("GTK_A11Y=none",line)
        self.assertIn("timeout 60",line)

    def test_cleanup_refuses_mounted_tree(self):
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        cleanup=build.split("cleanup() {",1)[1].split("trap cleanup EXIT",1)[0]
        self.assertIn("findmnt -rn -o TARGET",cleanup)
        self.assertIn("refusing recursive removal",cleanup)
        self.assertLess(cleanup.index("refusing recursive removal"),cleanup.index("rm -rf"))
        self.assertIn("--one-file-system",cleanup)

if __name__=="__main__":unittest.main()
