from pathlib import Path
import sys
import xml.etree.ElementTree as ET

if len(sys.argv)==3:
    for kind in ('alarm','timer'):
        old,new=[ET.parse(Path(d)/(kind+'-row.ui')) for d in sys.argv[1:]]
        for tag in ('object','signal','binding'):
            assert [x.attrib for x in old.iter(tag)]==[x.attrib for x in new.iter(tag)]
        assert new.find(f".//class[@name='elvora-{kind}']") is not None
    for action in ('start','pause','reset','delete'):
        button=new.find(f".//object[@id='{action}_button']")
        assert button.find(f".//class[@name='elvora-{action}']") is not None
    for stack in new.findall(".//object[@class='GtkStack']"):
        assert stack.findtext("property[@name='transition-type']")=='crossfade'
else:
    patch=Path('patches/clocks/50-controls.patch').read_text()
    assert patch.count('>crossfade<')==4
    for name in ('start','pause','reset','delete','timer','alarm'):
        assert '.elvora-'+name in patch
print('ELVORA_CLOCKS_OK')
