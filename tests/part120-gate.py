import runpy
import tempfile
import unittest
from pathlib import Path

class Gate(unittest.TestCase):
    def test_welcome(self):
        welcome=runpy.run_path('image/ubuntu/oobe/elvora-live-welcome')
        self.assertTrue(welcome['live']('quiet boot=casper ---'))
        self.assertFalse(welcome['live']('root=UUID=1234 ro quiet splash'))
        self.assertFalse(welcome['live']('noboot=casper'))
        self.assertEqual(len(welcome['TOUR']),3)

    def test_architectures(self):
        timing=runpy.run_path('tests/boot-timing.py')
        with tempfile.TemporaryDirectory() as tmp:
            for arch,modes in timing['MODES'].items():
                for mode in modes:
                    path=Path(tmp)/f'boot-{mode}-serial.log'
                    path.write_text('ELVORA_ROOT_UPTIME_S=18.41\r\nELVORA_LIVE_ROOT_OK firmware=uefi\n')
                self.assertEqual(timing['collect'](arch,Path(tmp))['kernel_to_live_root_seconds'],dict.fromkeys(modes,18.41))
                path.write_text('ELVORA_LIVE_ROOT_OK\n')
                with self.assertRaises(ValueError):timing['collect'](arch,Path(tmp))

if __name__=='__main__':unittest.main()
