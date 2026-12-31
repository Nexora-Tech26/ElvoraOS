"""Elvora Material app icons. Each alias shares one design across GTK and Shell."""
from pathlib import Path
from math import cos,sin,pi
import hashlib
import random
import re
import tempfile

# Coordinates in a 100-unit square. Paths are original Elvora interpretations.
OUTLINES={
'Circle':'M50 2a48 48 0 1 1 0 96a48 48 0 1 1 0-96Z',
'Square':'M22 3H78Q97 3 97 22V78Q97 97 78 97H22Q3 97 3 78V22Q3 3 22 3Z',
'Oval':'M12 37C27 -6 109 -1 88 63S-9 101 12 37Z',
'Pill':'M36 15H64A35 35 0 0 1 64 85H36A35 35 0 0 1 36 15Z',
'Arch':'M5 84V48A45 45 0 0 1 95 48V84Q95 96 83 96H17Q5 96 5 84Z',
'Fan':'M5 80V16Q5 4 17 4Q96 4 96 83Q96 96 83 96H20Q5 96 5 80Z',
'Clam shell':'M6 17Q6 6 17 6H49Q94 6 94 51V83Q94 94 83 94H51Q6 94 6 49Z',
'Semi circle':'M3 73A47 59 0 0 1 97 73Q97 84 86 84H14Q3 84 3 73Z',
'Heart':'M50 95Q45 95 15 62C-18 25 21 -10 50 18C79 -10 118 25 85 62Q55 95 50 95Z',
'Ghostish':'M6 83V47A44 44 0 0 1 94 47V83Q94 102 78 91Q70 83 62 91Q50 102 38 91Q30 83 22 91Q6 102 6 83Z',
'Bun':'M17 49C-7 34 9 4 50 4S107 34 83 49C107 66 91 96 50 96S-7 66 17 49Z',
'Puffy':'M21 21C22 -4 78 -4 79 21C104 22 104 78 79 79C78 104 22 104 21 79C-4 78 -4 22 21 21Z',
'Puffy diamond':'M50 6C70 -6 80 13 83 25C107 38 99 64 83 75C78 92 62 101 50 94C30 105 19 88 17 75C-4 65 -4 35 17 25C19 12 30 -5 50 6Z',
'Pixel circle':'M30 4H70V12H84V22H92V34H98V66H92V78H84V88H70V96H30V88H16V78H8V66H2V34H8V22H16V12H30Z',
'Pixel triangle':'M42 6H58V18H68V32H78V48H88V64H96V88H4V64H12V48H22V32H32V18H42Z',
}


def rounded(points,k):
    def mix(a,b):
        return '%.2f %.2f'%tuple(x+(y-x)*k for x,y in zip(a,b))
    path='M'+mix(points[-1],points[0])
    for i,p in enumerate(points):
        path+='L'+mix(p,points[i-1])+'Q%.2f %.2f '%p+mix(p,points[(i+1)%len(points)])
    return path+'Z'


for name,points in {
    'Triangle':[(50,-5),(107,92),(-7,92)],
    'Diamond':[(50,-3),(103,50),(50,103),(-3,50)],
    'Slanted':[(21,7),(100,7),(79,93),(0,93)],
    'Arrow':[(2,12),(64,12),(101,50),(64,88),(2,88)],
    'Pentagon':[(50,0),(100,36),(83,96),(17,96),(0,36)],
    'Gem':[(24,5),(76,5),(101,39),(66,94),(34,94),(-1,39)]
}.items():
    OUTLINES[name]=rounded(points,.19)


def petals(count,inner,curve,phase=0):
    pts=[]
    for i in range(count*2):
        a=(i+phase)*pi/count-pi/2
        r=inner if i%2 else 50
        pts.append((50+r*cos(a),50+r*sin(a)))
    return rounded(pts,curve)


for n in (4,6,7,9,12):
    OUTLINES[f'Cookie {n}']=petals(n,40,.47,.5)
for name,args in {
    'Clover 4':(4,23,.32,1),'Clover 8':(8,30,.34),'Flower':(6,27,.36),
    'Boom':(8,32,.08),'Soft boom':(8,32,.32),'Burst':(16,36,.06),
    'Soft burst':(16,36,.37),'Sunny':(10,38,.22),'Very sunny':(20,41,.25)
}.items():
    OUTLINES[name]=petals(*args)
SHAPES=tuple(OUTLINES)
OPTIONS=('Random',)+SHAPES

# Master glyphs use a shared 24-unit grid, open counters and rounded strokes.
ART=[
('org.gnome.Nautilus system-file-manager folder','M2 6Q2 4 4 4H9L12 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18ZM3 10H21'),
('firefox firefox-esr org.mozilla.firefox web-browser','M18 4A10 10 0 1 0 22 12Q18 21 11 16Q5 9 18 4ZM14 10L18 6'),
('org.gnome.Settings gnome-control-center preferences-system','M3 7H8M14 7H21M3 17H12M18 17H21M8 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0'),
('org.gnome.Console org.gnome.Terminal utilities-terminal','M4 5L11 12L4 19M12 19H21'),
('org.gnome.TextEditor org.gnome.gedit accessories-text-editor','M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10M13 21H21'),
('org.gnome.Calculator accessories-calculator','M3 6H9M6 3V9M15 6H21M4 15L9 20M9 15L4 20M15 16H21M15 20H21'),
('org.gnome.Calendar x-office-calendar','M3 6H21V21H3ZM7 3V8M17 3V8M4 11H20M8 16H9M14 16H15'),
('org.gnome.Software system-software-install','M4 8H20L22 21H2ZM8 8V6A4 4 0 0 1 16 6V8M9 15H15M12 12V18'),
('org.elvora.Installer','M12 2V15M6 9L12 15L18 9M3 16V21H21V16'),
('org.elvora.Manager utilities-system-monitor org.gnome.SystemMonitor','M2 13H6L10 4L14 20L18 11H22'),
('org.elvora.BootCreator drive-removable-media','M8 3H16V9H8ZM6 9H18V17Q18 22 12 22Q6 22 6 17ZM12 14V17'),
('org.elvora.Welcome','M20 5H8L3 12L8 19H20M4 12H16'),
('org.elvora.Utilities applications-utilities','M14 3A6 6 0 0 0 9 11L3 17L7 21L13 15A6 6 0 0 0 21 9L17 12L12 7Z'),
('preferences-desktop-theme elvora-appearance','M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z'),
('org.gnome.Loupe org.gnome.eog org.gnome.Photos image-viewer','M2 5H22V20H2ZM3 17L9 11L14 16L18 12L22 16M15 9H16'),
('org.gnome.Music multimedia-audio-player','M9 16V6L20 3V15M9 16a3 3 0 1 0 0 1ZM20 15a3 3 0 1 0 0 1Z'),
('org.gnome.clocks org.gnome.Clocks','M12 2a10 10 0 1 0 .01 0M12 6V12L16 15'),
('org.gnome.Maps','M12 22Q4 14 4 10A8 8 0 0 1 20 10Q20 14 12 22ZM12 7a3 3 0 1 0 .01 0'),
('org.gnome.Contacts','M12 3a4 4 0 1 0 .01 0M3 21C3 11 21 11 21 21Z'),
('org.gnome.Weather','M7 19A5 5 0 0 1 6 9A7 7 0 0 1 19 11A4 4 0 0 1 18 19Z'),
('org.gnome.Totem org.gnome.Showtime vlc','M6 3L21 12L6 21Z'),
('libreoffice-writer libreoffice-startcenter org.gnome.Papers','M5 2H15L20 7V22H5ZM9 10H16M9 14H16M9 18H13'),
('libreoffice-calc','M3 3H21V21H3ZM4 9H21M4 15H21M10 4V20'),
('libreoffice-impress','M2 4H22V17H2ZM12 17V22M8 13L12 9L16 12'),
('org.gnome.DiskUtility gnome-disks','M12 2a10 10 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0M15 10L19 6'),
('org.gnome.Snapshot camera-photo','M2 7H7L9 4H15L17 7H22V20H2ZM12 10a3.5 3.5 0 1 0 .01 0'),
('org.gnome.FileRoller','M4 3H20V21H4ZM12 3V12M10 12H14V16H10Z'),
('org.gnome.Extensions com.mattjakeman.ExtensionManager','M3 5H9A3 3 0 0 1 15 5H20V11A3 3 0 0 0 20 17V21H3Z'),
('org.gnome.Characters org.gnome.font-viewer','M3 21L12 3L21 21M7 14H17'),
('org.gnome.baobab','M9 3A9 9 0 1 0 21 15H9ZM13 2V11H22Q21 3 13 2Z'),
('org.gnome.SoundRecorder','M3 10V14M7 5V19M12 2V22M17 6V18M21 10V14'),
('org.gnome.Logs','M4 5H20M4 12H15M4 19H18'),
('org.elvora.Components','M3 4H10V11H3ZM15 4H21V11H15ZM3 16H21V21H3Z'),
('org.gnome.Meld code com.visualstudio.code','M8 6L2 12L8 18M16 6L22 12L16 18M14 3L10 21'),
('org.gnome.Connections','M2 3H16V14H2ZM8 18H22V8H20M14 18V22'),
]


def render(index,palette,shape,seed=0,art=ART):
    if shape=='Random':
        order=list(SHAPES)
        random.Random(seed).shuffle(order)
        shape=order[index%len(order)]
    role=('primary','secondary','tertiary')[index%3]
    bg,fg=palette[role],palette['on'+role.title()]
    if not all(re.fullmatch('#[0-9a-fA-F]{6}',c) for c in (bg,fg)):
        raise ValueError('Invalid icon color')
    size=1.48 if shape in ('Triangle','Pixel triangle','Clover 4') else (1.7 if shape in ('Diamond','Flower','Heart','Fan','Boom','Soft boom','Clover 8') else 1.94)
    y=58 if shape in ('Triangle','Pixel triangle','Semi circle','Fan') else 50
    x=42 if shape=='Fan' else 50
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">'
            f'<path fill="{bg}" d="{OUTLINES[shape]}"/>'
            f'<g transform="translate({x} {y}) scale({size}) translate(-12 -12)" '
            f'fill="none" stroke="{fg}" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="{art[index][1]}"/></g></svg>')


def generate(folder,palette,shape,seed=0,art=ART):
    icons=folder/'scalable/apps'
    icons.mkdir(parents=True,exist_ok=True)
    for i,(aliases,_) in enumerate(art):
        data=render(i,palette,shape,seed,art)
        for alias in aliases.split():
            (icons/(alias+'.svg')).write_text(data)
    (folder/'index.theme').write_text(f"""[Icon Theme]
Name={folder.name}
Comment=Elvora Material
Inherits=Adwaita,hicolor
Directories=scalable/apps

[scalable/apps]
Type=Scalable
Size=48
MinSize=8
MaxSize=512
Context=Applications
""")


def sync(interface,appearance,root,palette):
    current=interface.get_string('icon-theme')
    if current not in ('Elvora','Elvora-A','Elvora-B','Hatter','BeautySolar'):
        return
    shape=appearance.get_string('icon-shape')
    if shape not in OPTIONS:
        shape='Random'
    seed=appearance.get_uint('icon-seed')
    signature=hashlib.sha256(repr((shape,seed,sorted(palette.items()),ART,OUTLINES)).encode()).hexdigest()
    marker=root/current/'.elvora-version'
    if current in ('Elvora-A','Elvora-B') and marker.is_file() and marker.read_text()==signature:
        return
    name='Elvora-B' if current=='Elvora-A' else 'Elvora-A'
    target=root/name
    root.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        stage=Path(tmp)/name
        generate(stage,palette,shape,seed)
        (stage/'.elvora-version').write_text(signature)
        if target.exists():
            if target.is_symlink() or not (target/'.elvora-version').is_file():
                raise FileExistsError(target)
            target.rename(Path(tmp)/'old')
        stage.rename(target)
    interface.set_string('icon-theme',name)


if __name__=='__main__':
    import sys
    from palette import sweet_palette
    generate(Path(sys.argv[1]),sweet_palette('dark')['active'],'Random')
