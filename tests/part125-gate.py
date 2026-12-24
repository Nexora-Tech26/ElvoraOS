"""Check the registered patch and, on image builds, the shipped GtkBuilder UI."""
import json
from pathlib import Path
import subprocess
import sys
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root/'patches/manifest.json').read_text())
entry, = [e for e in manifest['apps'] if e.get('project') == 'GNOME/nautilus']
patch = root/'patches'/entry['file']
subprocess.run(['git', 'apply', '--stat', str(patch)], check=True)
added = '\n'.join(line for line in patch.read_text().splitlines() if line.startswith('+'))
for action in ('slot.up', 'slot.reload'):
    assert added.count('action-name: "'+action+'"') == 2
assert 'visible: bind template.show-history-controls' in added
assert 'max-width: 760sp' in added
assert 'max-sidebar-width: 288' in added

if len(sys.argv) > 1:
    for name in ('window', 'toolbar'):
        resource = f'/org/gnome/nautilus/ui/nautilus-{name}.ui'
        xml = subprocess.check_output(['gresource', 'extract', sys.argv[1], resource])
        ui = ET.fromstring(xml)
        buttons = ui.findall(".//object[@class='GtkButton']")
        actions = {b.findtext("property[@name='action-name']"): b for b in buttons}
        for action in ('slot.up', 'slot.reload'):
            button = actions[action]
            assert button.findtext("property[@name='tooltip-text']")
            assert button.findtext("property[@name='icon-name']")
        if name == 'window':
            assert ui.find(".//object[@id='tab_view']") is not None
            assert ui.find(".//object[@id='places_sidebar']") is not None
        else:
            assert ui.find(".//object[@id='elvora_navigation']") is not None
            assert ui.find(".//object[@id='path_bar']") is not None
    print('ELVORA_FILES_RESOURCES_OK')
