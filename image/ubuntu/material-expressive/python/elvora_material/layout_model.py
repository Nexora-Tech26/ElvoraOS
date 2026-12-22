"""Display-free layout contracts for Material surfaces and navigation."""
import re
from .gtk_model import spring, weighted_contour

_PAGE_ID=re.compile(r"[a-z][a-z0-9_-]{0,47}\Z")
ROLES=("primary","secondary","tertiary","surface","frame")

def page_id(value):
    if not isinstance(value,str) or not _PAGE_ID.fullmatch(value):
        raise ValueError("Invalid page ID")
    return value

def duration(contract,enabled,role="panel"):
    if role not in ("panel","shape","press"):raise ValueError("Invalid motion role")
    return contract["tokens"]["motion"][role] if enabled else 0

def surface_role(contract,role):
    if role not in ROLES:raise ValueError("Invalid surface role")
    return role, "text" if role=="frame" else contract["foreground"][role]

class ShapeMorph:
    """Continuous shape-to-shape retargeting using the canonical contour."""
    def __init__(self,contract,shape):
        self.contract=contract
        self._validate(shape)
        self.target=shape;self.source={shape:1.};self.started=0.;self.running=False
    def _validate(self,shape):
        if shape not in self.contract["shapes"]:raise ValueError("Unknown Elvora shape")
    def weights(self,now):
        t=spring(self.contract,now-self.started) if self.running else 1.
        weights={name:w*(1-t) for name,w in self.source.items() if w*(1-t)>1e-12}
        if t:weights[self.target]=weights.get(self.target,0.)+t
        return weights
    def retarget(self,shape,now,reduced=False):
        self._validate(shape)
        if shape==self.target:
            if reduced:self.finish()
            return
        self.source=self.weights(now);self.target=shape;self.started=now;self.running=not reduced
        if reduced:self.finish()
    def finish(self):
        self.source={self.target:1.};self.running=False
    def sample(self,width,height,now):
        return weighted_contour(self.contract,self.weights(now),width,height)
