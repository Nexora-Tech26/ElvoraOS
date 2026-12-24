#!/usr/bin/env python3
"""Rasterize the exact production JS Cairo paths; no compositor required."""
import json, math, subprocess, sys
from pathlib import Path
import cairo

fixtures=json.loads(subprocess.check_output(["node","tests/frame-visual-fixtures.mjs"]))
methods={"moveTo":"move_to","lineTo":"line_to","curveTo":"curve_to","closePath":"close_path","rectangle":"rectangle"}
def surface(w,h,scale):
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,math.ceil(w*scale),math.ceil(h*scale))
    s.set_device_scale(scale,scale)
    return s
def draw(ctx,commands,color=(.13,.11,.17)):
    for name,*args in commands:getattr(ctx,methods[name])(*args)
    ctx.set_source_rgb(*color);ctx.fill()
def pixel(s,x,y,scale):
    s.flush()
    off=int(y*scale)*s.get_stride()+int(x*scale)*4
    return int.from_bytes(s.get_data()[off:off+4],sys.byteorder)>>24
for f in fixtures:
    g=f["g"];w,h=g["width"],g["height"];i=g["inner"]
    for scale in [1,1.25,1.5,2]:
        whole=surface(w,h,scale);draw(cairo.Context(whole),f["path"])
        assert pixel(whole,1,h/2,scale)==255
        assert pixel(whole,w/2,h/2,scale)==0
        assert pixel(whole,i["x"],i["y"],scale)>200
        if scale in (1,2):
            combined=surface(w,h,scale);ctx=cairo.Context(combined)
            for sl in g["slices"]:
                tile=surface(sl["width"],sl["height"],scale)
                c=cairo.Context(tile);c.translate(-sl["x"],-sl["y"]);draw(c,f["path"])
                ctx.set_source_surface(tile,sl["x"],sl["y"]);ctx.paint()
            combined.flush();whole.flush()
            assert bytes(combined.get_data())==bytes(whole.get_data()),"slice seam"
        for panel in f["panels"]:
            l=panel["layout"];o=l["origin"];edge=l["edge"]
            prev=-1
            for commands in panel["paths"]:
                result=surface(w,h,scale);ctx=cairo.Context(result);draw(ctx,commands)
                result.flush();area=sum(result.get_data()[3::4]) if sys.byteorder=="little" else sum(result.get_data()[0::4])
                assert area>=prev;prev=area
            x,y=o["x"],o["y"]
            if edge in ("left","right"): y+=l["length"]/2;x+=(1 if edge=="left" else -1)*l["depth"]/2
            else: x+=l["length"]/2;y+=(1 if edge=="top" else -1)*l["depth"]/2
            assert pixel(result,x,y,scale)==255
            # At three points along each attachment the contour must meet the
            # frame across the entire seam, even at fractional device scales.
            for fraction in (.25,.5,.75):
                u=l["length"]*fraction
                for inset in (-1,0,1,2):
                    xx,yy=o["x"],o["y"]
                    if edge in ("left","right"):
                        xx+=inset if edge=="left" else -inset
                        yy+=u
                    else:
                        yy+=inset if edge=="top" else -inset
                        xx+=u
                    assert max(pixel(whole,xx,yy,scale),pixel(result,xx,yy,scale))>=250, (panel.get("name",edge),scale,xx,yy)
if len(sys.argv)>1:
    # Production contours, one panel per tile. The old diagnostic overlaid
    # every panel at once, giving a misleading impression of the desktop.
    f=fixtures[-1];g=f["g"];w,h=g["width"],g["height"]
    tile_w,tile_h=640,360
    output=surface(tile_w*2,(tile_h+28)*math.ceil(len(f["panels"])/2),1);ctx=cairo.Context(output)
    ctx.set_source_rgb(.075,.075,.09);ctx.paint()
    for index,p in enumerate(f["panels"]):
        x=(index%2)*tile_w;y=(index//2)*(tile_h+28)
        ctx.save();ctx.translate(x,y+24);ctx.scale(.5,.5)
        ctx.set_source_rgb(.30,.34,.43);ctx.rectangle(0,0,w,h);ctx.fill()
        draw(ctx,f["path"],(.125,.13,.16))
        draw(ctx,p["paths"][-1],(.125,.13,.16))
        for other in f["panels"]:
            if other is not p and other["layout"]["restDepth"]:
                # Resting tabs remain joined; no stacked open panels.
                draw(ctx,other["paths"][0],(.125,.13,.16))
        ctx.restore()
        ctx.set_source_rgb(.93,.92,.97);ctx.set_font_size(15)
        ctx.move_to(x+12,y+17);ctx.show_text(p["name"]+" — contour preview")
    path=Path(sys.argv[1]);path.parent.mkdir(parents=True,exist_ok=True);output.write_to_png(str(path))
print("ELVORA_FRAME_VISUAL_GATE_OK")
