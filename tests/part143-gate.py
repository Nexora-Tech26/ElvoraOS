import runpy
import sys
import subprocess
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path
base=Path('image/ubuntu/material-expressive')
sys.path.insert(0,str(base))
service=runpy.run_path(str(base/'elvora-palette'))
for h in range(24):
    assert service['scheduled_mode'](h)==('light' if 7<=h<19 else 'dark')
catalog=ET.parse('image/ubuntu/elvora-wallpapers.xml')
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['node','build/elvora-waves.mjs',tmp],check=True)
    names=set()
    for pair in catalog.findall('wallpaper'):
        for tag in ('filename','filename-dark'):
            path=Path(pair.findtext(tag))
            assert str(path.parent)=='/usr/share/backgrounds/elvora'
            root=ET.parse(Path(tmp)/path.with_suffix('.svg').name).getroot()
            assert root.get('viewBox')=='0 0 1600 900'
            names.add(path.name)
    assert len(names)==4
print('ELVORA_SCHEDULE_OK')
