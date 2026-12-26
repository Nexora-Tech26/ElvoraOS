"""Render original short, soft-attack system cues for the Elvora sound theme."""
import array
import math
from pathlib import Path
import subprocess
import sys

RATE=48000
# MIDI note, onset, decay length and relative amplitude.
CUES={
    "message-new-instant": [(76,0,.19,.68),(83,.063,.24,.52)],
    "message": [(71,0,.24,.62),(78,.082,.32,.54)],
    "dialog-information": [(71,0,.26,.65),(76,.09,.32,.58)],
    "dialog-warning": [(69,0,.22,.78),(64,.135,.32,.72)],
    "dialog-error": [(64,0,.27,.87),(59,.145,.35,.82)],
    "bell": [(76,0,.23,.7)],
    "audio-volume-change": [(79,0,.092,.48)],
    "device-added": [(64,0,.19,.64),(71,.078,.22,.57)],
    "device-removed": [(71,0,.19,.64),(64,.078,.22,.57)],
    "power-plug": [(59,0,.25,.58),(66,.08,.28,.53),(71,.16,.29,.45)],
    "power-unplug": [(66,0,.24,.6),(59,.087,.29,.5)],
    "battery-low": [(66,0,.23,.73),(66,.21,.29,.72)],
    "complete": [(64,0,.32,.6),(71,.095,.35,.56),(76,.19,.36,.48)],
}


def render(notes):
    samples=[0.]*(1+math.ceil(RATE*max(start+duration for _,start,duration,_ in notes)))
    for note,start,duration,level in notes:
        omega=math.tau*440*2**((note-69)/12)
        for i in range(math.floor(duration*RATE)):
            t=i/RATE
            env=math.sin(math.pi/2*min(1,t/.009))**2*(1-t/duration)**2
            phase=omega*t
            samples[round(start*RATE)+i]+=level*env*(math.sin(phase)+.12*math.sin(2*phase)+.035*math.sin(3*phase))
    pcm=array.array('h',(round(x*8300) for x in samples))
    if sys.byteorder!='little':
        pcm.byteswap()
    return pcm.tobytes()


def build(path):
    sounds=path/'stereo'
    sounds.mkdir(parents=True,exist_ok=True)
    (path/'index.theme').write_text('[Sound Theme]\nName=Elvora\nInherits=freedesktop\nDirectories=stereo\n\n[stereo]\nOutputProfile=stereo\n')
    for key,notes in CUES.items():
        dest=sounds/(key+'.oga')
        subprocess.run(['ffmpeg','-loglevel','error','-y','-f','s16le','-ar',str(RATE),
                        '-ac','1','-i','pipe:0','-ac','2','-c:a','libvorbis','-q:a','4',str(dest)],
                       input=render(notes),check=True)


if __name__=='__main__':
    build(Path(sys.argv[1]))
