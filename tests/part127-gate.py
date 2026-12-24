"""Verify retained Nautilus actions and template bindings before packaging."""
from collections import Counter
from pathlib import Path
import re
import sys

def contracts(source):
    return Counter(re.findall(
        r'(?<![\w-])(?:action(?:-name)?|menu-model|window-slot|view):\s*[^;]+;|'
        r'\w[\w:-]*\s*=>[^;]+;|'
        r'[\w.$]+\s+\w+\s*\{', source))

if len(sys.argv) == 3:
    before, after = map(Path, sys.argv[1:])
    for name in ('window', 'toolbar', 'sidebar-row'):
        path = 'ui/nautilus-'+name+'.blp'
        missing = contracts((before/path).read_text()) - contracts((after/path).read_text())
        if missing:
            raise SystemExit(f'{name} lost bindings: {missing}')
    css = (after/'style.css').read_text()
else:
    patch = Path('patches/files/50-navigation.patch').read_text()
    css = '\n'.join(line[1:] for line in patch.splitlines() if line.startswith('+'))
    assert not contracts('\n'.join(line[1:] for line in patch.splitlines() if line.startswith('-')))
    sample = 'Button up { action-name: "slot.up"; }'
    assert contracts(sample) - contracts(sample.replace('slot.up', 'slot.down'))

animations = re.findall(r'([^{}]+)\{([^{}]*\btransition:[^{}]*)\}', css)
controls = [body for selector, body in animations if '.elvora-tabs tab' in selector]
assert len(controls) == 1
assert all(prop in controls[0] for prop in ('border-radius', 'color', 'background-color'))
assert not re.search(r'\b(all|width|height|margin|padding)\b', controls[0])
assert 'transition-duration: 85ms' in css
print('ELVORA_FILES_MOTION_OK')
