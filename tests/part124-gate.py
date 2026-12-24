import sys
import tempfile
import unittest
from pathlib import Path

src = Path(__file__).resolve().parents[1]/'image/ubuntu/material-expressive'
sys.path.insert(0, str(src))
import gtk3_theme as theme
from palette import PAIRS, ROLES, accessible_palette, build_palette, contrast


class Settings:
    value = theme.BASE

    def get_string(self, key):
        return self.value

    def is_writable(self, key):
        return True

    def set_string(self, key, value):
        self.value = value


class Compatibility(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.ui = Settings()

    def update(self, mode):
        theme.sync(self.ui, self.root, build_palette(None, mode))

    def test_high_contrast(self):
        for mode in ('light', 'dark'):
            normal = build_palette('#345678', mode)
            data = accessible_palette(normal)
            self.assertNotEqual(data['active'], normal['active'])
            self.assertEqual(data['active'], data['palettes'][mode])
            for p in data['palettes'].values():
                self.assertEqual(set(p), set(ROLES))
                for a, b in PAIRS:
                    self.assertGreaterEqual(contrast(p[a], p[b]), 7)

    def test_modified_active_and_inactive(self):
        self.update('dark')
        css = self.root/theme.SLOTS[0]/'gtk-3.0/gtk.css'
        original = css.read_text()
        css.write_text(original+'/* local */')
        self.update('light')
        self.assertEqual(self.ui.value, theme.SLOTS[0])
        css.write_text(original)
        self.update('light')
        self.assertEqual(self.ui.value, theme.SLOTS[1])
        css.write_text('custom')
        self.update('dark')
        self.assertEqual(css.read_text(), 'custom')
        self.assertEqual(self.ui.value, theme.SLOTS[1])

    def test_upgrade(self):
        self.ui.value = theme.LEGACY[0]
        legacy = self.root/self.ui.value/'gtk-3.0/gtk.css'
        legacy.parent.mkdir(parents=True)
        legacy.write_text('legacy')
        for mode in ('dark', 'light', 'dark'):
            self.update(mode)
        self.assertEqual(legacy.read_text(), 'legacy')
        self.assertEqual(self.ui.value, theme.SLOTS[0])

    def test_symlink(self):
        (self.root/theme.SLOTS[0]).symlink_to(self.root/'missing')
        self.update('light')
        self.assertEqual(self.ui.value, theme.BASE)
        self.assertFalse((self.root/'missing').exists())

    def test_system_import(self):
        self.assertEqual((src/'gtk4-import.css').read_text().strip(),
                         '@import url("file:///usr/share/elvora/material-expressive/gtk4.css");')
        self.assertTrue((src/'gtk4.css').is_file())


if __name__ == '__main__':
    unittest.main()
