from pathlib import Path
import runpy
import sys
import xml.etree.ElementTree as ET
from unittest.mock import Mock

base=Path("image/ubuntu")
sys.path.insert(0,str(base/"material-expressive"))
service=runpy.run_path(str(base/"material-expressive/elvora-palette"))
for seed,expected in [("#ff0000","red"),("#00ff00","green"),("#888888","slate"),("#9933ff","purple")]:
    assert service["closest_accent"](seed)==expected
ui,settings=Mock(),Mock()
ui.get_string.return_value="blue"
ui.get_user_value.return_value=None
settings.get_boolean.return_value=True
sync=service["sync_accent"]
sync(ui,settings,"#ff0000",True)
ui.set_string.assert_not_called()
sync(ui,settings,"#ff0000",False)
ui.set_string.assert_called_once_with("accent-color","red")
settings.set_string.assert_called_once_with("last-wallpaper-accent","red")
ui.get_user_value.return_value="green"
ui.get_string.return_value="green"
settings.get_string.return_value="red"
sync(ui,settings,"#ff0000",False)
settings.set_boolean.assert_called_once_with("wallpaper-accent",False)
assert ui.set_string.call_count==1
office=base/'office'
pref=(office/'elvora.js').read_text()
assert pref.splitlines()[2:]==['pref("widget.use-xdg-desktop-portal.settings", 1);',
    'pref("font.name.sans-serif.x-western", "Elvora Pixel");',
    'pref("font.name.serif.x-western", "Elvora Pixel");',
    'pref("font.name.monospace.x-western", "Elvora Pixel Mono");']
doc=ET.parse(office/'elvora.xcd')
name='{http://openoffice.org/2001/registry}name'
assert {(node.get(name),prop.get(name)):prop.findtext('value') for node in doc.iter('node') for prop in node.findall('prop')}=={('Appearance','ApplicationAppearance'):'0',('Misc','SymbolStyle'):'auto'}
assert 'finalized' not in (office/'elvora.xcd').read_text()
build=Path('build/ubuntu-live.sh').read_text()
for token in ['xdg-desktop-portal-gnome','libreoffice-gtk3','defaults/pref/elvora.js','registry','elvora.xcd']:
    assert token in build
print("ELVORA_OFFICE_BROWSER_OK")
