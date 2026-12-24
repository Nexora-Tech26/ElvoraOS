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

    def test_wheel(self):
        from unittest.mock import Mock
        from elvora_material.gtk4_theme import wheel_target
        adj = Mock()
        adj.get_lower.return_value = 0
        adj.get_upper.return_value = 500
        adj.get_page_size.return_value = 160
        adj.get_step_increment.return_value = 48
        first = wheel_target(adj, 0, 1)
        self.assertEqual(wheel_target(adj, first, 1), 96)
        self.assertEqual(wheel_target(adj, 330, 1), 340)
        self.assertEqual(wheel_target(adj, 20, -1), 0)
        adj.get_page_size.return_value = 540
        self.assertEqual(wheel_target(adj, 0, 1), 0)

    def test_geometry(self):
        css = (root/'gtk4.css').read_text()
        self.assertIn('.navigation-sidebar > row:selected', css)
        self.assertIn('.horizontal.linked > button:only-child', css)


if __name__ == '__main__':
    unittest.main()
