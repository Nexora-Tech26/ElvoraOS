import os
import sys
import tempfile
import unittest
from unittest.mock import patch
sys.path.insert(0,'image/ubuntu/app-suite')
import elvora_usb as usb


class BootCreator(unittest.TestCase):
    def test_filter(self):
        disk=dict(type='disk',kname='sdb',rm=True,tran='usb',ro=False,size=1024,mountpoints=[None])
        self.assertTrue(usb.eligible(disk))
        for change in (dict(rm=False),dict(tran='sata'),dict(ro=True),dict(mountpoints=['/']),
                       dict(children=[dict(type='part',ro=False,mountpoints=['/boot'])]),
                       dict(children=[dict(type='crypt')]),dict(type='part')):
            self.assertFalse(usb.eligible({**disk,**change}))

    def test_iso(self):
        with tempfile.TemporaryFile() as f:
            f.truncate(65536)
            fd=f.fileno()
            with self.assertRaises(ValueError):
                usb.inspect_iso(fd)
            os.pwrite(fd,bytes.fromhex('55aa'),510)
            os.pwrite(fd,bytes.fromhex('01434430303101'),32768)
            self.assertEqual(usb.inspect_iso(fd)[2],65536)

    def test_transfer(self):
        with tempfile.TemporaryFile() as src,tempfile.TemporaryFile() as dst:
            data=os.urandom(4194304+2048)
            os.write(src.fileno(),data)
            events=[]
            def run():
                usb.transfer(src.fileno(),dst.fileno(),len(data),lambda *e:events.append(e))
            run()
            self.assertEqual(events[-1],(True,1))
            self.assertEqual(os.pread(dst.fileno(),len(data),0),data)
            with patch('os.pwrite',return_value=1), self.assertRaises(IOError):
                run()
            with patch('os.fsync',side_effect=lambda fd:os.pwrite(fd,b'XX',0)),self.assertRaises(IOError):
                os.pwrite(src.fileno(),b'YY',0)
                run()

    def test_changed_drive_or_capacity(self):
        target=('sdb','8:16',5,1024,'test','')
        with patch.object(usb,'open_target') as opened:
            for devices,size in [([('sdb','8:16',6,1024,'test','')],512),([target],2048)]:
                with patch.object(usb,'devices',return_value=devices),self.assertRaises(ValueError):
                    usb.write_iso('unused',(0,0,size),target,None)
            opened.assert_not_called()


if __name__=='__main__':
    unittest.main()
