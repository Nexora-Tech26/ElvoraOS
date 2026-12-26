"""Rebuild the OFL desktop and terminal derivatives with Python fontTools."""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen

root=Path(__file__).resolve().parents[1]/'image/ubuntu/fonts'


def polygon(pen,*points):
    pen.moveTo(points[0])
    for pt in points[1:]:
        pen.lineTo(pt)
    pen.closePath()


def build(style,mono):
    font=TTFont(root/f'Silkscreen-{style}.ttf',recalcTimestamp=False)
    glyphs=font['glyf']
    metrics=font['hmtx']
    for char,base in zip('ĄĆĘŁŃŚŹŻąćęłńśźż','ACELNSZZacelnszz'):
        name='uni%04X'%ord(char)
        src=font.getBestCmap()[ord(base)]
        pen=TTGlyphPen(None)
        glyphs[src].draw(pen,glyphs)
        right=glyphs[src].xMax
        if char.upper() in 'ĄĘ':
            x=right-125
            polygon(pen,(x,0),(x+125,0),(x+125,-125),(x+250,-125),(x+250,-250),(x,-250))
        elif char.upper()=='Ł':
            polygon(pen,(0,250),(0,375),(125,375),(125,250))
            x=375 if style=='Bold' else 250
            polygon(pen,(x,375),(x,500),(x+125,500),(x+125,375))
        elif char.upper()=='Ż':
            x=250 if style=='Regular' else 375
            polygon(pen,(x,750),(x,875),(x+125,875),(x+125,750))
        else:
            x=right-375
            polygon(pen,(x,750),(x,875),(x+125,875),(x+125,1000),(x+250,1000),(x+250,875),(x+125,875),(x+125,750))
        glyphs[name]=pen.glyph()
        glyphs[name].recalcBounds(glyphs)
        metrics[name]=(metrics[src][0],glyphs[name].xMin)
        for table in font['cmap'].tables:
            if table.isUnicode():
                table.cmap[ord(char)]=name
    if mono:
        # Keep terminal cells aligned across both weights, including wide symbols.
        converted={}
        source=font.getGlyphSet()
        for name in font.getGlyphOrder():
            g=glyphs[name]
            pen=TTGlyphPen(None)
            if g.numberOfContours:
                width=g.xMax-g.xMin
                scale=min(1,750/max(1,width))
                left=round((875-width*scale)/2)
                recording=DecomposingRecordingPen(source)
                source[name].draw(recording)
                recording.replay(TransformPen(pen,(scale,0,0,1,left-g.xMin*scale,0)))
            else:
                left=0
            converted[name]=pen.glyph()
            metrics[name]=(875 if metrics[name][0] else 0,left)
        for name,g in converted.items():
            glyphs[name]=g
        for tag in ('GPOS','GSUB','GDEF','fpgm','prep','cvt '):
            if tag in font:
                del font[tag]
        font['post'].isFixedPitch=1
        font['OS/2'].panose.bProportion=9
    family='Elvora Pixel'+(' Mono' if mono else '')
    ps=family.replace(' ','')+'-'+style
    names=font['name']
    for key in (1,2,3,4,6,16,17,18,21,22):
        names.removeNames(nameID=key)
    for key,value in {1:family,2:style,3:ps+'-1.0',4:family+' '+style,6:ps}.items():
        names.setName(value,key,3,1,1033)
    font['OS/2'].recalcUnicodeRanges(font)
    font['OS/2'].recalcAvgCharWidth(font)
    font.save(root/(ps+'.ttf'))


for weight in ('Regular','Bold'):
    for fixed in (False,True):
        build(weight,fixed)
