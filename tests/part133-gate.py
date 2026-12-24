from pathlib import Path
import sys
import xml.etree.ElementTree as ET

if len(sys.argv)==3:
    old,new=map(Path,sys.argv[1:])
    for name in ('day-entry.ui','hour-entry.ui','weather-widget.ui'):
        before,after=[ET.parse(d/name) for d in (old,new)]
        for tag in ('object','signal','binding','property'):
            def values(doc):
                return [(x.attrib,(x.text or '').strip()) for x in doc.iter(tag)
                        if x.get('name') not in ('enable-transitions','transition-duration')]
            assert values(before)==values(after), (name,tag)
        if name!='weather-widget.ui':
            assert after.find(".//class[@name='elvora-"+name.split('-')[0]+"']") is not None
    stack=after.find(".//object[@id='forecastStack']")
    assert stack.findtext("property[@name='enable-transitions']")=='True'
    for mode in ('Hourly','Daily'):
        scroll=stack.find(f".//object[@id='forecast{mode}ScrollWindow']")
        assert scroll.find(f"style/class[@name='elvora-{mode.lower()}']") is not None
    css=(new/'style.css').read_text()
else:
    css=Path('patches/weather/50-forecast.patch').read_text()
    assert 'enable-transitions' in css and 'transition-duration' in css
for selector in ('.elvora-hourly','.elvora-daily','.elvora-day:hover','.elvora-hour:hover',':focus-visible'):
    assert selector in css
print('ELVORA_FORECAST_OK')
