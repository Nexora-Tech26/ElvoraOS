#!/usr/bin/env python3
"""Compare the Python GTK adapter against generated canonical JS vectors."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"image/ubuntu/material-expressive"))
import gtk_model as model

class Gate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        path=Path(cls.tmp.name)
        subprocess.run(["node",str(ROOT/"build/generate-components.mjs"),str(path)],check=True)
        cls.contract=model.load_contract(path/"components.json")
        cls.fixtures=json.loads((path/"component-parity.json").read_text())
    @classmethod
    def tearDownClass(cls):cls.tmp.cleanup()
    def test_geometry_parity(self):
        for case in self.fixtures["shapes"]:
            actual=model.contour(self.contract,case["name"],case["w"],case["h"])
            self.assertEqual(len(actual),96)
            for a,b in zip(actual,case["points"]):
                for v,w in zip(a,b):self.assertAlmostEqual(v,w,places=7)
    def test_motion_parity(self):
        for case in self.fixtures["motion"]:
            self.assertAlmostEqual(model.spring(self.contract,case["t"]),case["value"],places=9)
    def test_retarget_and_reduced(self):
        t=model.ShapeTransition(self.contract,"iconButton")
        t.retarget("selected",0);before=t.sample(64,64,100)
        t.retarget("pressed",100)
        for a,b in zip(before,t.sample(64,64,100)):
            for x,y in zip(a,b):self.assertAlmostEqual(x,y,places=9)
        t.retarget("hover",120,True)
        actual=t.sample(64,64,120)
        expected=model.contour(self.contract,"blossom",64,64)
        for a,b in zip(actual,expected):
            for x,y in zip(a,b):self.assertAlmostEqual(x,y,places=9)
    def test_palette(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/"palette.json"
            mode,p=model.active_palette(self.contract,"light",path);self.assertEqual(mode,"light")
            self.assertEqual(p,self.contract["tokens"]["palette"]["light"])
            path.write_text(json.dumps({"version":1,"mode":"dark","palettes":self.contract["tokens"]["palette"]}))
            mode,p=model.active_palette(self.contract,None,path);self.assertEqual(mode,"dark")
            self.assertEqual(model.component_colors(self.contract,p,"widget","selected"),(p["tertiary"],p["onTertiary"]))
            self.assertEqual(model.component_colors(self.contract,p,"widget","disabled"),(p["surface"],p["text"]))
            path.write_text('{"version":1,"mode":"dark","palettes":{"dark":{"primary":"injection"}}}')
            self.assertEqual(model.active_palette(self.contract,"dark",path)[1],self.contract["tokens"]["palette"]["dark"])
    def test_states(self):
        self.assertEqual(model.select_state(True,True,True,True),"disabled")
        self.assertEqual(model.select_state(False,True,True,True),"pressed")
        self.assertEqual(model.select_state(False,False,True,True),"selected")
        self.assertEqual(model.select_state(False,False,False,True),"hover")
    def test_packaging(self):
        build=(ROOT/"build/ubuntu-live.sh").read_text()
        self.assertIn("generate-components.mjs",build)
        self.assertIn("elvora-components --self-test",build)
        self.assertIn("python3-gi-cairo",build)
        self.assertIn("org.elvora.Components.desktop",build)

if __name__=="__main__":unittest.main()
