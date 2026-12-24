"""Add GTK style classes without serializing or rewriting the rest of the UI."""
from pathlib import Path
import sys
import xml.etree.ElementTree as ET
from xml.parsers import expat

ROLES = {
    'tab-new-symbolic': 'new', 'open-menu-symbolic': 'menu',
    'edit-find-symbolic': 'search', 'zoom-in-symbolic': 'plus',
    'zoom-out-symbolic': 'minus', 'sidebar-show-right-symbolic': 'sidebar',
    'folder-symbolic': 'open', 'info-outline': 'sidebar',
}

def transform(data):
    tree = ET.fromstring(data)
    template = tree.find('template')
    app = {'EditorWindow':'editor', 'KgxWindow':'console'}[template.get('class')]
    parser = expat.ParserCreate()
    ends = []
    parser.EndElementHandler = lambda tag: ends.append(parser.CurrentByteIndex) if tag == 'object' else None
    parser.Parse(data, True)
    def objects(node):
        for child in node:
            yield from objects(child)
        if node.tag == 'object':
            yield node
    edits = []
    for obj, offset in zip(objects(tree), ends, strict=True):
        if obj.get('class') not in ('GtkButton','GtkMenuButton','GtkToggleButton'):
            continue
        icon = obj.findtext("property[@name='icon-name']")
        if icon not in ROLES:
            continue
        if data[offset:offset+9] != b'</object>':
            raise ValueError('Unsafe insertion point')
        style = f'<style><class name="elvora-{app}-{ROLES[icon]}"/></style>'
        edits.append((offset, style.encode()))
    if len(edits)<2:
        raise ValueError('Unexpected upstream controls')
    for offset, style in reversed(edits):
        data = data[:offset]+style+data[offset:]
    ET.fromstring(data)
    return data

if __name__ == '__main__':
    path = Path(sys.argv[1])
    path.write_bytes(transform(path.read_bytes()))
