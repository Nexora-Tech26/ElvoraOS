from pathlib import Path
import sys

panels = ['panels/mouse/cc-mouse-panel.blp', 'panels/sound/cc-sound-panel.blp']
if len(sys.argv) == 3:
    old, new = map(Path, sys.argv[1:])
    for name in panels:
        def controls(base):
            return [line.strip() for line in (base/name).read_text().splitlines()
                    if any(token in line for token in ('bind ', '=>', 'action-name:', 'stack:', 'setters {', '.compact:', '.reveal:'))]
        assert controls(old) == controls(new), name
    source = '\n'.join((new/name).read_text() for name in panels + ['shell/style.css','shell/cc-window.blp'])
else:
    source = Path('patches/settings/50-navigation.patch').read_text()
assert source.count('styles ["elvora-tabs"]') == 2
assert 'max-width: 540sp' in source
assert 'styles ["elvora-settings"]' in source
assert 'styles ["elvora-speaker-test"]' in source
for selector in ('.boxed-list > row:first-child', '.boxed-list > row:last-child',
                 '.elvora-tabs button:checked', '.elvora-tabs button:focus-visible',
                 '.elvora-speaker-test', '.boxed-list switch', '.boxed-list scale highlight'):
    assert '.elvora-settings '+selector in source, selector
print('ELVORA_SETTINGS_COMPONENTS_OK')
