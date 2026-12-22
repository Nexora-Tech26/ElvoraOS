#!/usr/bin/env python3
"""Display-free feedback contracts; real widgets are exercised by ISO gallery."""
from pathlib import Path
import tempfile
import shutil
import sys
import unittest
import subprocess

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
        from elvora_material import feedback_model,style,gtk_model,palette
        cls.model,cls.style,cls.palette=feedback_model,style,palette
        subprocess.run(["node",str(ROOT/"build/generate-components.mjs"),str(path)],check=True)
        cls.contract=gtk_model.load_contract(path/"components.json")
    @classmethod
    def tearDownClass(cls):
        sys.path.pop(0);cls.tmp.cleanup()
    def test_slider_range(self):
        self.assertEqual(self.model.slider_range(-1,1,.1,0),(-1,1,.1,0))
        for args in ((1,1,1,1),(3,1,1,2),(0,1,0,0),(0,1,2,0),(0,1,.1,2),(0,1,.1,float("nan")),(0,1,.1,True)):
            with self.assertRaises(ValueError):self.model.slider_range(*args)
    def test_invalid_fractions(self):
        for value in (-.1,1.1,float("inf"),float("nan"),None,False,"0.5"):
            with self.assertRaises(ValueError):self.model.fraction(value)
    def test_motion_continuity(self):
        motion=self.model.ProgressMotion(.1);motion.retarget(.9,10,200)
        values=[motion.sample(i) for i in range(10,110,10)]
        self.assertEqual(values,sorted(values))
        previous=motion.sample(110);motion.retarget(.2,110,200)
        self.assertAlmostEqual(motion.sample(110),previous)
        values=[motion.sample(i) for i in range(110,311,10)]
        self.assertEqual(values,sorted(values,reverse=True))
        self.assertTrue(all(.2<=x<=.9 for x in values))
        self.assertEqual(motion.sample(310),.2);self.assertFalse(motion.running)
    def test_reduced_motion(self):
        motion=self.model.ProgressMotion();motion.retarget(.6,0,100)
        motion.retarget(.7,20,0)
        self.assertFalse(motion.running);self.assertEqual(motion.sample(20),.7)
        motion.retarget(.1,50,100);self.assertEqual(motion.finish(),.1)
    def test_state_and_response(self):
        for state in ("idle","busy","success","error"):
            icon,title=self.model.status_spec(state)
            self.assertTrue(icon.endswith("-symbolic"));self.assertTrue(title)
        with self.assertRaises(ValueError):self.model.status_spec("unknown")
        self.assertTrue(self.model.is_confirmed("confirm"))
        for response in ("cancel","close","",None,True):
            self.assertFalse(self.model.is_confirmed(response))
    def test_feedback_palette(self):
        for palette in self.contract["tokens"]["palette"].values():
            fill=self.model.feedback_color(palette)
            self.assertGreaterEqual(self.palette.contrast(fill,palette["surface"]),3)
            for motion in (True,False):
                css=self.style.widget_css(palette,motion)
                for token in ("elvora-material-slider:focus-visible","elvora-material-progress progress","elvora-material-dialog button:focus-visible","elvora-material-status .status-error"):
                    self.assertIn(token,css)
                if not motion:self.assertNotIn("180ms",css)
    def test_packaging_and_native_contract(self):
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        self.assertIn("feedback.py feedback_model.py",build)
        self.assertIn("elvora-components --self-test",build)
        source=(MATERIAL/"python/elvora_material/feedback.py").read_text()
        for token in ("Gtk.Scale.new_with_range","Gtk.ProgressBar","Adw.AlertDialog.new","set_default_response(\"cancel\")","set_close_response(\"cancel\")","remove_tick_callback","GLib.source_remove","notify::gtk-enable-animations","get_mapped","announce("):
            self.assertIn(token,source)
        gallery=(MATERIAL/"elvora-components").read_text()
        for token in ('navigation.select("feedback")','Gtk.AccessibleRole.SLIDER','old_progress.disposed','dialog.close()','not app.progress.timer'):
            self.assertIn(token,gallery)

if __name__=="__main__":unittest.main()
