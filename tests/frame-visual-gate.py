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
if len(sys.argv)>1:
    f=fixtures[0];g=f["g"]
    output=surface(g["width"],g["height"],1);ctx=cairo.Context(output)
    ctx.set_source_rgb(.55,.48,.67);ctx.paint();draw(ctx,f["path"])
    for p in f["panels"]:draw(ctx,p["paths"][-1])
    path=Path(sys.argv[1]);path.parent.mkdir(parents=True,exist_ok=True);output.write_to_png(str(path))
print("ELVORA_FRAME_VISUAL_GATE_OK")
