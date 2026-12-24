from pathlib import Path
import re
import sys

if len(sys.argv) == 3:
    old, source = (Path(arg).read_text() for arg in sys.argv[1:])
    for line in old.splitlines():
        if 'bind ' in line or '=>' in line or 'menu-model:' in line:
            assert line.strip() in source, line
else:
    source = Path('patches/settings/50-navigation.patch').read_text()
    for name in ('elvora-find','elvora-query','elvora-sections'):
        assert '.'+name in source
    assert 'runuser -u nobody' in Path('build/ubuntu-live.sh').read_text()
for item in ('elvora-find','elvora-query','elvora-sections','680sp','sidebar-width-fraction: 0.30'):
    assert item in source, item
print('ELVORA_SETTINGS_NAVIGATION_OK')
