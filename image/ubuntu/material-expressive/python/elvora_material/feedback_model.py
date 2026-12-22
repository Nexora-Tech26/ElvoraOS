"""Display-independent contracts for feedback controls."""
import math
from .palette import contrast

def number(value):
    if isinstance(value,bool) or not isinstance(value,(int,float)) or not math.isfinite(value):
        raise ValueError("Expected finite number")
    return float(value)

def slider_range(lower,upper,step,value):
    lower,upper,step,value=map(number,(lower,upper,step,value))
    if lower>=upper or not 0<step<=upper-lower or not lower<=value<=upper:
        raise ValueError("Invalid slider range")
    return lower,upper,step,value

def fraction(value):
    value=number(value)
    if not 0<=value<=1:raise ValueError("Progress must be between 0 and 1")
    return value

def feedback_color(palette):
    return palette["primary"] if contrast(palette["primary"],palette["surface"])>=3 else palette["text"]

class ProgressMotion:
    def __init__(self,value=0):
        self.target=self.start=fraction(value)
        self.started=0;self.duration=0
    @property
    def running(self):return self.duration>0
    def sample(self,now):
        if not self.running:return self.target
        t=max(0,min(1,(now-self.started)/self.duration))
        if t>=1:return self.finish()
        return self.start+(self.target-self.start)*(1-(1-t)**3)
    def finish(self):
        self.duration=0;self.start=self.target
        return self.target
    def retarget(self,value,now,duration):
        value=fraction(value);now=number(now);duration=number(duration)
        if duration<0:raise ValueError("Negative duration")
        self.start=self.sample(now);self.target=value;self.started=now
        self.duration=duration if self.start!=value else 0
        if not self.running:self.finish()

STATES={
    "idle":("dialog-information-symbolic","Ready"),
    "busy":("content-loading-symbolic","Working"),
    "success":("emblem-ok-symbolic","Complete"),
    "error":("dialog-error-symbolic","Error"),
}
def status_spec(state):
    if state not in STATES:raise ValueError("Unknown feedback state")
    return STATES[state]

def is_confirmed(response):return response=="confirm"
