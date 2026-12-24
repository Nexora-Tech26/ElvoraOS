"""Verify the Elvora Files patch and the resulting native GTK resources."""
from pathlib import Path
import subprocess
import sys
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
patch = (root/'patches/files/50-navigation.patch').read_text()
added = '\n'.join(line[1:] for line in patch.splitlines() if line.startswith('+'))
expected = {
    'window': {'elvora-places', 'elvora-tabs', 'elvora-add-tab', 'elvora-nav'},
    'sidebar-row': {'elvora-place'},
    'toolbar': {'elvora-tools', 'elvora-search', 'elvora-create', 'elvora-nav'},
}
for classes in expected.values():
    for name in classes:
        assert '"'+name+'"' in added and '.'+name in added, name
assert added.count('"elvora-nav"') == 2
assert 'tab_bar.autohide: true;' in added and 'autohide: false;' in added
assert 'action-name: "win.new-tab";' in added
assert ':dir(rtl)' in added and ':focus-visible' in added

if len(sys.argv) > 1:
    def resource(name):
        return subprocess.check_output(['gresource', 'extract', sys.argv[1],
                                        '/org/gnome/nautilus/'+name])
    css = resource('style.css').decode()
    for name, classes in expected.items():
        ui = ET.fromstring(resource('ui/nautilus-'+name+'.ui'))
        actual = {c.get('name') for c in ui.findall('.//style/class')}
        assert classes <= actual, (name, classes - actual)
        for style in classes:
            assert '.'+style in css
        if name == 'window':
            bar = ui.find(".//object[@id='tab_bar']")
            button = bar.find(".//object[@class='GtkButton']")
            assert button.findtext("property[@name='action-name']") == 'win.new-tab'
            assert button.findtext("property[@name='tooltip-text']")
    print('ELVORA_FILES_GEOMETRY_OK')
