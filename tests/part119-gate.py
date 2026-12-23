from configparser import ConfigParser
from pathlib import Path
import subprocess
import unittest

class Recovery(unittest.TestCase):
    def test_progress(self):
        c=ConfigParser()
        c.read('image/ubuntu/boot/plymouth/elvora.plymouth')
        self.assertTrue(c.getboolean('boot-up','UseProgressBar'))
        self.assertFalse(c.getboolean('boot-up','SuppressMessages'))
        t=c['two-step']
        for width,height in [(320,240),(640,480),(800,600),(1280,720)]:
            self.assertLess(t.getint('ProgressBarWidth'),width)
            # Plymouth aligns within available space after subtracting asset size.
            logo=(height-72)*t.getfloat('WatermarkVerticalAlignment')
            spinner=height*t.getfloat('VerticalAlignment')-48
            bar=(height-5)*t.getfloat('ProgressBarVerticalAlignment')
            self.assertLess(logo+72,spinner)
            self.assertLess(spinner+96,bar)
            self.assertLess(bar+5,height)

    def test_recovery(self):
        cmd=['sh','image/ubuntu/boot/elvora-recovery']
        banner=subprocess.check_output(cmd+['--banner'],text=True)
        self.assertIn('Sign in',banner)
        output=subprocess.check_output(cmd,input='invalid\nq\n',text=True)
        self.assertIn('Choose',output)
        self.assertIn('ConditionKernelCommandLine=elvora.recovery=1',Path('image/ubuntu/boot/elvora-recovery-banner.service').read_text())
        engine=Path('image/ubuntu/installer/elvora-install-image').read_text()
        line=next(l for l in engine.splitlines() if 'title ElvoraOS (Recovery console)' in l)
        for token in ['systemd.unit=multi-user.target','elvora.recovery=1','$safe_extra','console=tty0','elvora-recovery.conf']:
            self.assertIn(token,line)
        self.assertNotIn('init=/bin/sh',line)

if __name__=='__main__':unittest.main()
