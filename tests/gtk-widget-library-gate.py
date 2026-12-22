#!/usr/bin/env python3
"""Stage the same package as ISO packaging, then test the display-free API."""
import ast
import json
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
        from elvora_material import style,gtk_model
        cls.style=style
        subprocess.run(["node",str(ROOT/"build/generate-components.mjs"),str(path)],check=True)
        cls.contract=gtk_model.load_contract(path/"components.json")
    @classmethod
    def tearDownClass(cls):
        sys.path.pop(0)
        cls.tmp.cleanup()

    def test_scoped_selectors(self):
        for palette in self.contract["tokens"]["palette"].values():
            css=self.style.widget_css(palette)
            selectors=re.findall(r"([^{}]+)\{[^{}]*\}",css)
            self.assertGreater(len(selectors),20)
            for selector in selectors:
                for part in selector.split(","):
                    self.assertTrue(part.strip().startswith(".elvora-material .elvora-"),part)
            for class_name in ("shape-button","material-switch","material-input","material-dropdown","material-menu","material-popup"):
                self.assertIn(".elvora-"+class_name,css)
    def test_palette_contrast(self):
        for mode,p in self.contract["tokens"]["palette"].items():
            self.assertEqual(self.style.validate_palette(p),p)
            css=self.style.widget_css(p)
            for key in ("surface","text","primary","onPrimary","muted"):
                self.assertIn(p[key],css,mode)
            broken=dict(p);broken["text"]=p["surface"]
            with self.assertRaises(ValueError):self.style.widget_css(broken)
            injection=dict(p);injection["primary"]="#000000; color: red"
            with self.assertRaises(ValueError):self.style.widget_css(injection)
    def test_motion_preference(self):
        p=self.contract["tokens"]["palette"]["dark"]
        self.assertIn("180ms",self.style.widget_css(p,True))
        self.assertNotIn("180ms",self.style.widget_css(p,False))
        self.assertIn("transition: none",self.style.widget_css(p,False))
    def test_package_contract(self):
        src=(MATERIAL/"python/elvora_material/widgets.py").read_text()
        tree=ast.parse(src)
        classes={n.name for n in tree.body if isinstance(n,ast.ClassDef)}
        funcs={n.name for n in tree.body if isinstance(n,ast.FunctionDef)}
        self.assertTrue({"MaterialTheme","ExpressiveButton"}<=classes)
        self.assertTrue({"switch","entry","password_entry","dropdown","menu_button"}<=funcs)
        for token in ("Gtk.Switch","Gtk.Entry","Gtk.PasswordEntry","Gtk.DropDown","Gtk.MenuButton","Gio.MenuModel","insert_action_group","set_measure_overlay","remove_tick_callback","remove_provider_for_display"):
            self.assertIn(token,src)
    def test_iso_and_gallery(self):
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        gallery=(MATERIAL/"elvora-components").read_text()
        self.assertIn("dist-packages/elvora_material",build)
        self.assertIn("elvora-components --self-test",build)
        self.assertIn("from elvora_material.widgets",gallery)
        for token in ("Gtk.PasswordEntry","Gtk.Switch"):
            self.assertNotIn(token,gallery) # uses the library instead
        for token in ('activate_action("activate"','activate_action("status"','activate_action("reset"','old_theme.disposed'):
            self.assertIn(token,gallery)

if __name__=="__main__":unittest.main()
