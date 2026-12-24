from pathlib import Path
import sys
import re
root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'image/ubuntu/material-expressive'))
from palette import sweet_palette, contrast, PAIRS
for mode in ('dark','light'):
    result = sweet_palette(mode)
    p = result['active']
    assert p == result['palettes'][mode]
    for bg,fg in PAIRS:
        assert contrast(p[bg],p[fg]) >= 4.5
assert sweet_palette('dark')['active']['frame']=='#241832'
patch = (root/'patches/settings/50-navigation.patch').read_text()
assert 'transition-duration: 85ms' in patch
assert not re.search(r'^-.*(=>|bind |action-name:|menu-model:|stack:)',patch,re.M)
print('ELVORA_SETTINGS_MOTION_AND_PALETTE_OK')
