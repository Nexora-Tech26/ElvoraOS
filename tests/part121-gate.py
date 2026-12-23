import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'image/ubuntu/material-expressive'))
import gtk3_theme as theme

class Settings:
    value=theme.BASE
    def get_string(self,key):return self.value
    def is_writable(self,key):return True
    def set_string(self,key,value):self.value=value

class Theme(unittest.TestCase):
    def test_switch(self):
        with tempfile.TemporaryDirectory() as tmp:
            ui=Settings()
            for mode,slot in [('dark',0),('dark',0),('light',1)]:
                result=theme.build_palette('#7398AD',mode)
                theme.sync(ui,tmp,result)
                self.assertEqual(ui.value,theme.SLOTS[slot])
                folder=Path(tmp)/ui.value/'gtk-3.0'
                self.assertIn(result['active']['primary'],(folder/'gtk.css').read_text())
                self.assertIn('Adwaita/gtk-dark.css',(folder/'gtk-dark.css').read_text())
            for name in ['HighContrast','Custom']:
                ui.value=name
                theme.sync(ui,tmp,result)
                self.assertEqual(ui.value,name)
                self.assertFalse((Path(tmp)/name).exists())
    def test_native_parser(self):
        import gi
        gi.require_version('Gtk','3.0')
        from gi.repository import Gtk
        for mode in ('dark','light'):
            css=theme.render(theme.build_palette(None,mode))
            provider=Gtk.CssProvider()
            errors=[]
            provider.connect('parsing-error',lambda obj,section,error:errors.append(str(error)))
            provider.load_from_data(css.encode())
            self.assertEqual(errors,[])
            if Gtk.Settings.get_default():
                button=Gtk.Button(label="Apply")
                button.get_style_context().add_class("suggested-action")
                button.get_style_context().add_provider(provider,Gtk.STYLE_PROVIDER_PRIORITY_USER)
                actual=button.get_style_context().get_color(Gtk.StateFlags.NORMAL)
                expected=theme.rgb(theme.build_palette(None,mode)["active"]["onPrimary"])
                self.assertEqual(tuple(round(x*255) for x in (actual.red,actual.green,actual.blue)),expected)
                button.destroy()

if __name__=='__main__':unittest.main()
