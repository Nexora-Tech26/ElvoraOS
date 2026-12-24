from pathlib import Path
import re
import sys
import runpy

def verify(old,new,name):
    tag='elvora-'+name
    assert new.count(tag)==1
    clean=new.replace('<style><class name="'+tag+'"/></style>', '').replace('\n  styles ["'+tag+'"]','')
    # Only the approved geometry values may differ. All actions, signals,
    # safety labels and breakpoint conditions must be byte-identical.
    before,after={
        'monitor':('name="spacing">10<','name="spacing">14<'),
        'characters':('name="default-width">800<','name="default-width">840<'),
        'disks':('sidebar-width-fraction: 0.3;', 'sidebar-width-fraction: 0.32;'),
        'maps':('sidebar-width-fraction: 0.35;', 'sidebar-width-fraction: 0.32;')
    }[name]
    assert clean in (old,old.replace(before,after,1)),name

if len(sys.argv)==2:
    info=runpy.run_path('/tmp/utility-layout.py')
    verify(Path('../original-window').read_text(),Path('../patched-window').read_text(),info['APPS'][sys.argv[1]][0])
else:
    info=runpy.run_path('build/utility-layout.py')
    css=Path('image/ubuntu/material-expressive/gtk4.css').read_text()
    for name,_ in info['APPS'].values():
        assert '.elvora-'+name in css
        for source,bp in [('<interface><object class="AdwApplicationWindow"><signal name="activate" handler="run"/></object></interface>',False),
                          ('template $Window: Adw.ApplicationWindow {\n  sidebar-width-fraction: 0.3;\n}',True)]:
            verify(source,info['adapt'](source,name,bp),name)
print('ELVORA_UTILITIES_OK')
