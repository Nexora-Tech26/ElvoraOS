"""Run inside the built root, or with a local directory of rendered PNGs."""
import runpy
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
local = len(sys.argv)>1
base = Path('image/ubuntu/material-expressive' if local else '/usr/local/libexec/elvora/material-expressive')
sys.path.insert(0,str(base))
service=runpy.run_path(str(base/'elvora-palette'))
catalog=ET.parse('image/ubuntu/elvora-wallpapers.xml' if local else '/usr/share/gnome-background-properties/elvora.xml')
import gi
gi.require_version("GdkPixbuf","2.0")
from gi.repository import GdkPixbuf
seeds=set()
for pair in catalog.findall('wallpaper'):
    for tag,mode in [('filename','light'),('filename-dark','dark')]:
        path=Path(pair.findtext(tag))
        if local:
            path=Path(sys.argv[1])/path.name
        assert GdkPixbuf.Pixbuf.get_file_info(str(path))[1:]==(3840,2160)
        seed,detected=service['sample_file'](path,True)
        assert detected==mode,(path,detected)
        seeds.add(seed)
assert len(seeds)==4
print('ELVORA_WALLPAPERS_OK')
