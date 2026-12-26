import sys
import unittest
from unittest.mock import patch
from subprocess import TimeoutExpired

sys.path.insert(0,'image/ubuntu/app-suite')
from elvora_manager import volumes,storage


class Storage(unittest.TestCase):
    root=dict(source='overlay',target='/',fstype='overlay',size=100,used=85,avail=10)

    def test_reserved_space(self):
        title,detail,fraction=volumes([self.root])[0]
        self.assertEqual((title,fraction),('/',.85))
        self.assertIn('Low space',detail)

    def test_mounts(self):
        usb=dict(self.root,source='/dev/sdb1',target='/media/A&B',fstype='ext4')
        usb['vfs-options']='ro,noexec'
        rows=volumes([usb,dict(usb,source='/dev/loop0'),self.root,dict(usb,source='tmpfs')])
        self.assertEqual([r[0] for r in rows],['/','/media/A&B'])
        self.assertIn('Read-only',rows[1][1])
        self.assertNotIn('Low space',rows[1][1])

    def test_missing_counters(self):
        for size in (None,0,'-',20):
            self.assertIsNone(volumes([dict(self.root,size=size)])[0][2])

    def test_scan_errors(self):
        with patch('subprocess.check_output',side_effect=[TimeoutExpired('findmnt',5),OSError(),b'bad']):
            for _ in range(3):
                self.assertIsNone(storage())


if __name__=='__main__':
    unittest.main()
