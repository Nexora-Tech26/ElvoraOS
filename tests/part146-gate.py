from pathlib import Path
import tempfile
import sys
import unittest
from types import SimpleNamespace
import configparser
sys.path.insert(0,'image/ubuntu/app-suite')
import elvora_manager as model

class ManagerTests(unittest.TestCase):
    def test_cpu(self):
        a=model.cpu_times('cpu 10 0 20 60 10 0 0 0 8 0')
        b=model.cpu_times('cpu 40 0 40 100 20 0 0 0 9 0')
        self.assertEqual(a,(100,70))
        self.assertEqual(model.utilization(a,b),.5)
        for previous in [None,b,(300,120),(190,0)]:
            self.assertIsNone(model.utilization(previous,b))

    def test_snapshot(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/'meminfo').write_text('MemTotal: 1024 kB\nMemAvailable: 256 kB')
            (root/'uptime').write_text('100.9 500')
            data=model.snapshot(root,lambda _:SimpleNamespace(used=12,total=40))
            self.assertEqual(data['ram'],(768*1024,1024*1024))
            self.assertEqual(data['disk'],(12,40))
            self.assertEqual(data['uptime'],100)
            self.assertIsNone(data['cpu'])

    def test_unavailable(self):
        def offline(_): raise OSError()
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            (root/'stat').write_text('cpu x')
            (root/'meminfo').write_text('MemTotal: 1 kB\nMemAvailable: 2 kB')
            data=model.snapshot(root,offline)
            for key in ('cpu','ram','disk','uptime'):
                self.assertIsNone(data[key])

    def test_entry(self):
        parser=configparser.ConfigParser()
        parser.read('image/ubuntu/app-suite/org.elvora.Manager.desktop')
        self.assertEqual(parser['Desktop Entry']['Exec'],'elvora-manager')
        self.assertEqual(len(set(tool[3] for tool in model.TOOLS)),6)
        self.assertTrue(all(tool[3][0] not in ('sudo','pkexec','sh') for tool in model.TOOLS))

unittest.main()
