from pathlib import Path
import sys
if len(sys.argv)==3:
    old = Path(sys.argv[1]).read_text()
    ui = Path(sys.argv[2])
    panel = (ui/'buttons-basic.blp').read_text()
    assert panel.replace('    "elvora-basic",\n','',1) == old
    assert 'cal.solve' in panel and 'cal.clear' in panel
    assert panel.count('"number-button"') == 10
    css = (ui/'style.css').read_text()
else:
    css = Path('patches/calculator/50-layout.patch').read_text()
    assert '+    "elvora-basic",' in css
for name in ('number-button','operator-button','clear-button','suggested-action','keyboard-activating'):
    assert 'button.'+name in css
assert 'button:focus-visible' in css and 'var(--accent-bg-color)' in css
print('ELVORA_CALCULATOR_LAYOUT_OK')
