from pathlib import Path
import tempfile
import sys
import xml.etree.ElementTree as ET
from unittest.mock import Mock
sys.path.insert(0,'image/ubuntu/material-expressive')
from elvora_icons import ART,SHAPES,OPTIONS,render,sync
from palette import build_palette,contrast

assert len(set(SHAPES))==13
for mode in ('dark','light'):
    p=build_palette('#aa3520',mode)['active']
    for shape in OPTIONS:
        for i in range(len(ART)):
            svg=ET.fromstring(render(i,p,shape))
            assert contrast(svg[0].get('fill'),svg[1].get('stroke'))>=4.5
    def order(seed):
        return [ET.fromstring(render(i,p,'Random',seed))[0].get('d') for i in range(35)]
    assert len(set(order(0)[:13]))==13 and order(1)!=order(0)==order(0)

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    interface=Mock()
    appearance=Mock()
    interface.get_string.return_value='Hatter'
    appearance.get_string.return_value='Random'
    appearance.get_uint.return_value=0
    sync(interface,appearance,root,p)
    interface.set_string.assert_called_once_with('icon-theme','Elvora-A')
    interface.get_string.return_value='Elvora-A'
    sync(interface,appearance,root,p)
    assert interface.set_string.call_count==1
    other=build_palette('#2255ff','dark')['active']
    sync(interface,appearance,root,other)
    def icon(slot):
        return ET.parse(root/('Elvora-'+slot)/'scalable/apps/org.gnome.Nautilus.svg').getroot()[0]
    assert icon('A').get('d')==icon('B').get('d')
    assert icon('A').get('fill')!=icon('B').get('fill')
    appearance.get_string.return_value='Circle'
    interface.get_string.return_value='Elvora-B'
    sync(interface,appearance,root,other)
    assert icon('A').get('d')==ET.fromstring(render(0,p,'Circle'))[0].get('d')
    interface.get_string.return_value='Custom'
    interface.reset_mock()
    sync(interface,appearance,root,p)
    interface.set_string.assert_not_called()

# The two flat edges of Pill rise at 45 degrees. The foreground stays upright.
import re
pill=ET.fromstring(render(0,p,'Pill'))
x,y,u,v=map(float,re.match(r'M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)',pill[0].get('d')).groups())
assert u-x==y-v>0 and 'rotate' not in pill[1].get('transform')
print('ELVORA_ICONS_OK')
