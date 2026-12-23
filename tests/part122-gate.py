import json
import sys
import tempfile
import unittest
from pathlib import Path

root = Path('image/ubuntu/material-expressive').resolve()
sys.path.insert(0, str(root/'python'))
import elvora_material
elvora_material.__path__.append(str(root))
from elvora_material.gtk4_theme import colors, render, build_palette


class Theme(unittest.TestCase):
    def test_modes(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp)/'palette.json'
            data = build_palette('#AA7733', 'dark')
            path.write_text(json.dumps(data))
            for dark, mode in [(True, 'dark'), (False, 'light')]:
                p = colors(path, dark)
                self.assertEqual(p, data['palettes'][mode])
                self.assertIn('--accent-bg-color: '+p['primary'], render(p, True))
                self.assertNotIn('transition:', render(p, False))
            data['palettes']['dark']['text'] = 'red; }'
            path.write_text(json.dumps(data))
            self.assertEqual(colors(path, True), build_palette(None, 'dark')['active'])

    def test_geometry(self):
        css = (root/'gtk4.css').read_text()
        self.assertIn('.navigation-sidebar > row:selected', css)
        self.assertIn('.horizontal.linked > button:only-child', css)


if __name__ == '__main__':
    unittest.main()
