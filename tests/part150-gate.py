import os
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest.mock import patch

sys.path.insert(0,'image/ubuntu/app-suite')
import elvora_cleanup as cleanup


class Cleanup(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        env=patch.dict(os.environ,XDG_CACHE_HOME=tmp.name)
        env.start()
        self.addCleanup(env.stop)
        self.folder=Path(tmp.name)/'thumbnails'/'normal'
        self.folder.mkdir(parents=True)
        self.name='a'*32+'.png'

    def file(self,name,days=40):
        path=self.folder/name
        path.write_bytes(b'preview')
        stamp=time.time()-86400*days
        os.utime(path,(stamp,stamp))
        return path

    def test_selective(self):
        old=self.file(self.name)
        temp=self.file(self.name+'.ABC123',9)
        keep=[self.file('photo.png'),self.file('b'*32+'.png',20),
              self.file(self.name+'.ABC124',1)]
        root,items,errors=cleanup.scan()
        self.assertEqual(errors,0)
        self.assertEqual([len(v) for v in items.values()],[1,1])
        self.assertTrue(old.exists())
        self.assertEqual(cleanup.remove(root,{'Cached thumbnails':items['Cached thumbnails']})[0],1)
        self.assertFalse(old.exists())
        self.assertTrue(all(p.exists() for p in keep+[temp]))

    def test_change(self):
        old=self.file(self.name)
        root,items,_=cleanup.scan()
        old.write_bytes(b'new')
        self.assertEqual(cleanup.remove(root,items),(0,0))
        self.assertTrue(old.exists())

    def test_links(self):
        old=self.file(self.name)
        (self.folder/('b'*32+'.png')).symlink_to(old)
        os.link(old,self.folder/'other')
        self.assertFalse(any(cleanup.scan()[1].values()))

    def test_directory_replaced(self):
        old=self.file(self.name)
        root,items,_=cleanup.scan()
        target=self.folder.rename(self.folder.with_name('outside'))
        self.folder.symlink_to(target)
        self.assertEqual(cleanup.remove(root,items),(0,0))
        self.assertTrue(old.exists())


if __name__=='__main__':
    unittest.main()
