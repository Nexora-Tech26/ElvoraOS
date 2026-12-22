"""Portable Python adapter for the canonical generated Elvora component contract."""
import json
import math
from pathlib import Path
import re
import os
if __package__:
    from .palette import contrast, PAIRS
else:
    from palette import contrast, PAIRS

RGB=re.compile(r"#[0-9a-fA-F]{6}\Z")
CONTRACT=Path("/usr/share/elvora/material-expressive/components.json")

def load_contract(path=CONTRACT):
    data=json.loads(Path(path).read_text())
    if data["version"]!=1 or data["points"]!=96:
        raise ValueError("Unsupported Elvora component contract")
    return data

def state_dir():
    base=os.environ.get("XDG_STATE_HOME","")
    return (Path(base) if base and Path(base).is_absolute() else Path.home()/".local/state")/"elvora/material-expressive"

def active_palette(contract,mode=None,state_file=None):
    if mode is not None and mode not in ("light","dark"):
        raise ValueError("Invalid mode")
    path=state_file or state_dir()/"palette.json"
    try:
        if path.stat().st_size>32768: raise ValueError("Palette too large")
        data=json.loads(path.read_text())
        selected=mode or data["mode"]
        p=data["palettes"][selected]
        expected=contract["tokens"]["palette"][selected]
        if data["version"]!=1 or set(p)!=set(expected) or not all(isinstance(v,str) and RGB.fullmatch(v) for v in p.values()):
            raise ValueError("Invalid palette")
        if any(contrast(p[a],p[b])<4.5 for a,b in PAIRS):raise ValueError("Unsafe palette contrast")
        return selected,p
    except (OSError,ValueError,KeyError,TypeError):
        selected=mode or "dark"
        return selected,contract["tokens"]["palette"][selected].copy()

def rgb(color):
    if not isinstance(color,str) or not RGB.fullmatch(color): raise ValueError("Invalid RGB")
    return tuple(int(color[i:i+2],16)/255 for i in (1,3,5))

def select_state(disabled=False,pressed=False,selected=False,hover=False):
    return "disabled" if disabled else "pressed" if pressed else "selected" if selected else "hover" if hover else "rest"

def component_colors(contract,palette,component,state):
    if state not in contract["stateShapes"][component]: raise ValueError("Unknown state")
    role="surface" if state=="disabled" else contract["components"][component]["role"]
    foreground=contract["foreground"][role]
    rgb(palette[role]);rgb(palette[foreground])
    if contrast(palette[role],palette[foreground])<4.5:raise ValueError("Component contrast below 4.5:1")
    return palette[role],palette[foreground]

def contour(contract,name,width,height):
    if not all(math.isfinite(v) and 0<v<=16384 for v in (width,height)):raise ValueError("Invalid dimensions")
    shape=contract["shapes"][name];hw,hh=width/2,height/2
    result=[]
    for i in range(contract["points"]):
        angle=i*2*math.pi/contract["points"]-math.pi/2;ux,uy=math.cos(angle),math.sin(angle)
        if shape["kind"]=="superellipse":
            power=shape["power"];r=(abs(ux)**power+abs(uy)**power)**(-1/power)
        elif shape["kind"]=="radial":
            r=shape["base"]+shape["amplitude"]*math.cos(shape["lobes"]*angle+shape["phase"])
        else:
            lo,hi=0,min(1/abs(ux) if abs(ux)>1e-10 else math.inf,1/abs(uy) if abs(uy)>1e-10 else math.inf)
            for _ in range(24):
                mid=(lo+hi)/2;x,y=mid*ux*hw,mid*uy*hh
                quadrant=(0 if x<0 else 1) if y<0 else (3 if x<0 else 2)
                r=shape["r"][quadrant]*min(hw,hh);ax,ay=abs(x),abs(y)
                inside=ax<=hw and ay<=hh and (not r or ax<=hw-r or ay<=hh-r or (ax-hw+r)**2+(ay-hh+r)**2<=r*r)
                if inside:lo=mid
                else:hi=mid
            r=lo
        result.append((hw+hw*r*ux,hh+hh*r*uy))
    return result

def weighted_contour(contract,weights,width,height):
    if not weights or any(not math.isfinite(w) or w<0 or name not in contract["shapes"] for name,w in weights.items()):raise ValueError("Invalid weights")
    total=sum(weights.values())
    if not math.isfinite(total) or total<=0:raise ValueError("Empty weights")
    result=[[0.,0.] for _ in range(contract["points"])]
    for name,w in weights.items():
        if not w:continue
        for i,p in enumerate(contour(contract,name,width,height)):
            for axis in (0,1):result[i][axis]+=p[axis]*w/total
    return result

def draw_contour(context,points):
    def midpoint(a,b):return [(a[i]+b[i])/2 for i in (0,1)]
    start=midpoint(points[-1],points[0]);context.new_path();context.move_to(*start)
    for i,p in enumerate(points):
        end=midpoint(p,points[(i+1)%len(points)])
        context.curve_to(start[0]+(p[0]-start[0])*2/3,start[1]+(p[1]-start[1])*2/3,
                         end[0]+(p[0]-end[0])*2/3,end[1]+(p[1]-end[1])*2/3,*end)
        start=end
    context.close_path()

def spring(contract,elapsed,duration=None):
    motion=contract["tokens"]["motion"];ms=motion["shape"] if duration is None else duration
    if ms<=0 or elapsed>=ms:return 1.
    if elapsed<=0:return 0.
    t=elapsed/ms;d=motion["damping"];w=motion["angularFrequency"]
    offset=math.exp(-d*t)*(-math.cos(w*t)-d/w*math.sin(w*t))
    if t>.8:
        u=(t-.8)/.2;offset*=1-u*u*(3-2*u)
    return max(0.,min(1.,1+offset))

class ShapeTransition:
    def __init__(self,contract,component,state="rest"):
        self.contract=contract;self.component=component;self.state=state
        self.target=contract["stateShapes"][component][state];self.source={self.target:1.}
        self.start=0.;self.running=False
    def weights(self,now):
        t=spring(self.contract,now-self.start) if self.running else 1.
        weights={name:w*(1-t) for name,w in self.source.items() if w*(1-t)>1e-12}
        if t:weights[self.target]=weights.get(self.target,0.)+t
        return weights
    def retarget(self,state,now,reduced=False):
        target=self.contract["stateShapes"][self.component][state];self.state=state
        if target==self.target:
            if reduced:self.finish()
            return
        self.source=self.weights(now);self.target=target;self.start=now;self.running=not reduced
    def finish(self):
        self.source={self.target:1.};self.running=False
    def sample(self,width,height,now):
        return weighted_contour(self.contract,self.weights(now),width,height)
