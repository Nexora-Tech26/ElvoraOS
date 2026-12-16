"""Continuous-corner path geometry in GTK logical pixels."""
import math
def squircle_path(width,height,radius=22):
    if not all(math.isfinite(v) and v>=0 for v in (width,height,radius)):
        raise ValueError("Invalid dimensions")
    r=min(radius,width/2,height/2)
    k=r*0.72
    w,h=width,height
    return (f"M {r} 0 L {w-r} 0 C {w-r+k} 0 {w} {r-k} {w} {r} "
            f"L {w} {h-r} C {w} {h-r+k} {w-r+k} {h} {w-r} {h} "
            f"L {r} {h} C {r-k} {h} 0 {h-r+k} 0 {h-r} "
            f"L 0 {r} C 0 {r-k} {r-k} 0 {r} 0 Z")
def gsk_path(width,height,radius=22):
    import gi
    gi.require_version("Gsk","4.0")
    from gi.repository import Gsk
    return Gsk.Path.parse(squircle_path(width,height,radius))
