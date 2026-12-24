from pathlib import Path
import sys
import xml.etree.ElementTree as ET

if len(sys.argv)==3:
    for name in ('image_view.ui','image_window.ui'):
        old,new=[ET.parse(Path(d)/name) for d in sys.argv[1:]]
        for tag in ('object','signal','binding','property'):
            def values(doc):
                return [(x.attrib,(x.text or '').strip()) for x in doc.iter(tag)
                        if x.get('name') not in ('spacing','transition-duration')]
            assert values(old)==values(new), (name,tag)
        assert new.findtext(".//property[@name='transition-duration']")=='190'
        if name=='image_view.ui':
            for key,side in [('prev_button','leading'),('next_button','trailing'),
                             ('zoom_out','leading'),('zoom_in','trailing')]:
                button=new.find(f".//object[@id='{key}']")
                assert button.find(f"style/class[@name='elvora-{side}']") is not None
else:
    patch=Path('patches/gallery/50-controls.patch').read_text()
    assert patch.count('>190</property>')==2
    for side in ('leading','trailing'):
        assert patch.count(f'name="elvora-{side}"')==2
        for direction in ('ltr','rtl'):
            assert f'.elvora-{side}:dir({direction})' in patch
    assert ':focus-visible' in patch
print('ELVORA_GALLERY_OK')
