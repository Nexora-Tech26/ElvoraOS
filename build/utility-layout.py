"""Small, reversible geometry and CSS hooks for Ubuntu utility sources."""
import re
from pathlib import Path
import xml.etree.ElementTree as ET

APPS = {
    'gnome-system-monitor': ('monitor', ['interface.ui','interface.blp']),
    'gnome-disk-utility': ('disks', ['gdu-window.blp','gdu-window.ui','disks.ui']),
    'gnome-characters': ('characters', ['window.ui','window.blp']),
    'gnome-maps': ('maps', ['main-window.blp','main-window.ui']),
}

def adapt(source, name, blueprint):
    if blueprint:
        match=re.search(r'template\s+\$?\w+\s*:\s*(?:Adw|Gtk)\.ApplicationWindow\s*\{',source)
        tag='\n  styles ["elvora-'+name+'"]'
    else:
        ET.fromstring(source)
        match=re.search(r'<(?:template|object)\b[^>]*(?:parent|class)="(?:Adw|Gtk|Hdy)ApplicationWindow"[^>]*>',source)
        tag='<style><class name="elvora-'+name+'"/></style>'
    if not match:
        raise ValueError('Unknown utility window: '+name)
    offset=match.end()
    result=source[:offset]+tag+source[offset:]
    changes={
        'monitor':('<property name="spacing">10</property>', '<property name="spacing">14</property>'),
        'characters':('<property name="default-width">800</property>', '<property name="default-width">840</property>'),
        'maps':('sidebar-width-fraction: 0.35;', 'sidebar-width-fraction: 0.32;'),
        'disks':('sidebar-width-fraction: 0.3;', 'sidebar-width-fraction: 0.32;'),
    }
    old,new=changes[name]
    if old in result:
        result=result.replace(old,new,1)
    if not blueprint:
        ET.fromstring(result)
    return result

def main(package):
    name,files=APPS[package]
    for filename in files:
        for path in sorted(Path('.').rglob(filename)):
            if any(part in ('debian','.pc','tests','subprojects') for part in path.parts):
                continue
            original=path.read_text()
            try:
                result=adapt(original,name,path.suffix=='.blp')
            except ValueError:
                continue
            Path('../original-window').write_text(original)
            Path('../patched-window').write_text(result)
            path.write_text(result)
            print('Elvora utility',package,path)
            return
    raise SystemExit('No supported native window for '+package)

if __name__=='__main__':
    import sys
    main(sys.argv[1])
