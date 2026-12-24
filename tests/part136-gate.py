from pathlib import Path
import runpy
import sys
import tempfile
import configparser

base=Path('image/ubuntu/material-expressive')
sys.path.insert(0,str(base))
service=runpy.run_path(str(base/'elvora-palette'))
choose=service['choose_wallpaper']
mode=service['image_mode']
assert mode([(0,0,0,0),(255,255,255)])=='light'
assert mode([(20,20,20)]*8+[(255,255,0)])=='dark'
bright=('#55ff55','light')
dark=('#222266','dark')
assert choose('dark',{'dark':bright,'light':bright},True)==bright
assert choose('light',{'dark':dark,'light':dark},True)==dark
assert choose('dark',{'dark':bright,'light':dark},True)==(bright[0],'dark')
assert choose('dark',{'dark':bright},False)==(bright[0],'dark')
assert choose('dark',{},True)==(None,'dark')
with tempfile.TemporaryDirectory() as tmp:
    folder=Path(tmp)
    path=folder/'gtk.css'
    path.write_text((base/'gtk4-import.css').read_text())
    sync=service['sync_gtk4']
    sync(folder,'/* dark */')
    assert '/* dark */' in path.read_text()
    sync(folder,'/* light */')
    assert '/* light */' in path.read_text()
    path.write_text('/* custom */')
    sync(folder,'/* replacement */')
    assert path.read_text()=='/* custom */'
settings=configparser.ConfigParser()
settings.read(base.parent/'99_elvora_blur.gschema.override')
apps=settings['org.gnome.shell.extensions.blur-my-shell.applications']
assert apps.getboolean('blur') and apps.getboolean('enable-all')
assert apps.getint('opacity')==204 and not apps.getboolean('dynamic-opacity')
assert apps.getboolean('unblur-when-fullscreen')
print('ELVORA_WALLPAPER_GLASS_OK')
