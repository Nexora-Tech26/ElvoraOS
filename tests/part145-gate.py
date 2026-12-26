import runpy
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0,'image/ubuntu/material-expressive')
cache=runpy.run_path(sys.path[0]+'/elvora-palette')['WallpaperSamples']()
with tempfile.TemporaryDirectory() as tmp, patch.dict(cache.read.__globals__,{}) as env:
    with patch.dict(env,{'sample_file':lambda path,mode: calls.append(path) or path.read_bytes()}):
        calls=[]
        path=Path(tmp)/'wall.png'
        uri=path.as_uri()
        path.write_bytes(b'dark')
        for _ in range(50):
            assert cache.read(uri)==b'dark'
        assert len(calls)==1
        other=Path(tmp)/'new.png'
        other.write_bytes(b'blue')
        other.replace(path)
        assert cache.read(uri)==b'blue'
        path.unlink()
        assert cache.read(uri) is None
        assert cache.read('https://example.invalid/wall.png') is None
        for i in range(4):
            path.write_bytes(bytes(i+1))
            assert cache.read(uri)==bytes(i+1)
            assert len(cache.cache)<=2
print('ELVORA_WALLPAPER_CACHE_OK')
