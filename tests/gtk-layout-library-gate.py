#!/usr/bin/env python3
"""Display-free checks for the installed Material layout library."""
import ast
import math
from pathlib import Path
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
        from elvora_material import style,gtk_model,layout_model
        cls.style,cls.gtk,cls.model=style,gtk_model,layout_model
        subprocess.run(["node",str(ROOT/"build/generate-components.mjs"),str(path)],check=True)
        cls.contract=gtk_model.load_contract(path/"components.json")
    @classmethod
    def tearDownClass(cls):
        sys.path.pop(0);cls.tmp.cleanup()

    def test_shape_transition_continuity(self):
        for shape in self.contract["shapes"]:
            morph=self.model.ShapeMorph(self.contract,shape)
            morph.retarget("petal",0)
            before=morph.sample(188,156,100)
            morph.retarget("wave",100)
            after=morph.sample(188,156,100)
            for a,b in zip(before,after):
                for x,y in zip(a,b):self.assertAlmostEqual(x,y,places=8)
            for x,y in morph.sample(188,156,200):
                self.assertTrue(math.isfinite(x) and math.isfinite(y))
                self.assertTrue(0<=x<=188 and 0<=y<=156)
            morph.finish()
            for a,b in zip(morph.sample(188,156,400),self.gtk.contour(self.contract,"wave",188,156)):
                for x,y in zip(a,b):self.assertAlmostEqual(x,y,places=8)
    def test_reduced_motion_and_validation(self):
        m=self.model.ShapeMorph(self.contract,"rosette")
        m.retarget("asymmetric",100,True)
        self.assertFalse(m.running);self.assertEqual(m.weights(100),{"asymmetric":1.})
        with self.assertRaises(ValueError):m.retarget("invalid",200)
        for role in ("panel","shape","press"):
            self.assertGreater(self.model.duration(self.contract,True,role),0)
            self.assertEqual(self.model.duration(self.contract,False,role),0)
    def test_page_semantics(self):
        self.assertEqual(self.model.page_id("workspace-2"),"workspace-2")
        for bad in (None,"","a b","a/b","x"*49,"<script>"):
            with self.assertRaises(ValueError):self.model.page_id(bad)
    def test_card_and_tile_contrast(self):
        from elvora_material.palette import contrast
        for p in self.contract["tokens"]["palette"].values():
            css=self.style.widget_css(p)
            for role in self.model.ROLES:
                bg,fg=self.model.surface_role(self.contract,role)
                self.assertGreaterEqual(contrast(p[bg],p[fg]),4.5)
                self.assertIn(f".elvora-material-card.tone-{role}",css)
                self.assertIn(f".elvora-material-tile.tone-{role}",css)
            for token in ("elvora-material-sidebar","elvora-material-tabs","row:selected","button:checked"):
                self.assertIn(token,css)
    def test_native_navigation_and_lifecycle_contract(self):
        path=MATERIAL/"python/elvora_material/containers.py"
        source=path.read_text()
        names={n.name for n in ast.parse(source).body if isinstance(n,ast.ClassDef)}
        self.assertTrue({"ShapeTile","AnimatedTabs","SidebarView","_StackNavigation"}<=names)
        for token in ("Gtk.Stack(","Gtk.StackSwitcher(","Gtk.StackSidebar(","Gtk.Revealer(",
                      "SLIDE_LEFT_RIGHT","CROSSFADE","set_transition_duration","remove_tick_callback",
                      "notify::gtk-enable-animations","get_visible_child_name","set_visible_child_name"):
            self.assertIn(token,source)
        widgets=(MATERIAL/"python/elvora_material/widgets.py").read_text()
        self.assertIn("self.layouts.append(layout)",widgets)
        self.assertIn("[*self.controls,*self.layouts]",widgets)
    def test_iso_gallery(self):
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        self.assertIn("containers.py layout_model.py",build)
        self.assertIn("elvora-components --self-test",build)
        gallery=(MATERIAL/"elvora-components").read_text()
        for token in ('navigation.select("layouts")','tabs.select("detail")','metric.set_shape("wave")','old_tile.disposed','revealer.get_transition_duration()==0'):
            self.assertIn(token,gallery)

if __name__=="__main__":unittest.main()
