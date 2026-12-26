from pathlib import Path
import sys
import unittest
from unittest.mock import Mock,patch
from types import SimpleNamespace
sys.path.insert(0,'image/ubuntu/app-suite')
from elvora_manager import battery_summary,profile_state

class SmartPower(unittest.TestCase):
    def test_battery(self):
        for state,key,expected in [(1,'TimeToFull','until full'),(2,'TimeToEmpty','remaining')]:
            text,fraction=battery_summary({'IsPresent':True,'Percentage':56,'State':state,key:5400})
            self.assertEqual(fraction,.56)
            self.assertIn('1 h 30 min '+expected,text)
        self.assertEqual(battery_summary({'IsPresent':True,'Percentage':0,'State':3})[1],0)

    def test_missing(self):
        for props in [{},{'IsPresent':False},{'IsPresent':True,'Percentage':float('nan')},
                      {'IsPresent':True,'Percentage':110}]:
            self.assertIsNone(battery_summary(props)[1])
        self.assertEqual(profile_state({}),{})

    def test_profiles(self):
        state=profile_state({'Profiles':[{'Profile':'balanced'},{'Profile':'power-saver'},
                                          {'Profile':'custom'}],'ActiveProfile':'balanced'})
        self.assertEqual(state,{'balanced':True,'power-saver':False})

    def test_writes(self):
        repo=SimpleNamespace(Adw=None,Gtk=None,Gio=Mock(),GLib=Mock())
        repo.GLib.Variant=lambda kind,value:value
        repo.GLib.Error=OSError
        with patch.dict(sys.modules,{'gi':Mock(),'gi.repository':repo}):
            from elvora_power import PowerPage,PPD
        page=PowerPage.__new__(PowerPage)
        proxy=Mock()
        page.proxies={'profiles':(proxy,[])}
        page.busy=False
        page.cancel=object()
        page.error=Mock()
        page.update=Mock()
        page.properties=lambda _:dict(Profiles=[{'Profile':'balanced'},{'Profile':'power-saver'}],ActiveProfile='balanced')
        for key in ('performance','balanced','unknown','power-saver','power-saver'):
            page.select(None,key)
        self.assertEqual(proxy.call.call_count,1)
        self.assertEqual(proxy.call.call_args.args[1],(PPD,'ActiveProfile','power-saver'))
        proxy.call_finish.side_effect=OSError()
        page.finished(proxy,None,page.cancel)
        self.assertFalse(page.busy)
        self.assertIn('permissions',page.error.set_text.call_args.args[0])
        page.busy=True
        page.finished(proxy,None,object())
        self.assertTrue(page.busy)

unittest.main()
