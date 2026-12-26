import array
import runpy
import sys
import subprocess
from pathlib import Path
sound=runpy.run_path('build/elvora-sounds.py')
seen=set()
for name,notes in sound['CUES'].items():
    raw=sound['render'](notes)
    assert raw not in seen,name
    seen.add(raw)
    pcm=array.array('h',raw)
    if sys.byteorder!='little':
        pcm.byteswap()
    assert pcm[0]==pcm[-1]==0
    assert 0<len(pcm)<sound['RATE']*.6
    assert 1000<max(map(abs,pcm))<16000
    if len(sys.argv)>1:
        file=Path(sys.argv[1])/'stereo'/(name+'.oga')
        decoded=subprocess.check_output(['ffmpeg','-v','error','-i',str(file),'-ac','1','-f','s16le','-'])
        assert abs(len(decoded)-len(raw))<4096 and any(decoded)
assert len(seen)==13
print('ELVORA_SYSTEM_SOUNDS_OK')
