"""Talk to the real headless compositor using Wayland's local wire protocol."""
import os
from pathlib import Path
import socket
import struct
import subprocess
import sys
import tempfile
import time


def send(sock, obj, opcode, payload=b''):
    sock.sendall(struct.pack('=II',obj,((8+len(payload))<<16)|opcode)+payload)


def words(*values):
    return struct.pack('='+len(values)*'I',*values)


def exact(sock,n):
    data=b''
    while len(data)<n:
        part=sock.recv(n-len(data))
        if not part:
            raise RuntimeError('Unexpected Wayland disconnect')
        data+=part
    return data


def barrier(sock,callback):
    send(sock,1,0,words(callback))
    events=[]
    while True:
        obj,header=struct.unpack('=II',exact(sock,8))
        size,op=header>>16,header&65535
        assert size>=8 and size%4==0
        data=exact(sock,size-8)
        if obj==1 and op==0:
            raise AssertionError(data)
        if obj==callback and op==0:
            return events
        events.append((obj,op,data))


def exercise(s):
    send(s,1,1,words(2))
    events=barrier(s,3)
    name=b'wl_compositor\0'
    ident,= [struct.unpack_from('=I',data)[0] for obj,op,data in events
             if (obj,op)==(2,0) and data[8:8+len(name)]==name]
    send(s,2,0,words(ident,len(name))+name.ljust(16,b'\0')+words(1,4))
    send(s,4,0,words(5))
    send(s,4,0,words(6))
    send(s,4,1,words(7))
    send(s,7,1,words(0,0,32,32))
    send(s,7,2,words(0,0,8,8))
    send(s,7,0)
    send(s,5,3,words(8))
    send(s,6,6)
    assert not any(obj==8 for obj,_,_ in barrier(s,9))
    send(s,5,6)
    send(s,5,6)
    assert [(op,len(data)) for obj,op,data in barrier(s,10) if obj==8]==[(0,4)]
    for obj in (5,6):
        send(s,obj,0)
    barrier(s,11)


def main(binary):
    with tempfile.TemporaryDirectory() as tmp:
        env=dict(os.environ,XDG_RUNTIME_DIR=tmp)
        env.pop('WAYLAND_SOCKET',None)
        path=Path(tmp)/'elvora-de-0'
        os.chmod(tmp,0o755)
        assert subprocess.run([binary,'--headless'],env=env,timeout=3).returncode!=0
        os.chmod(tmp,0o700)
        proc=subprocess.Popen([binary,'--headless'],env=env)
        try:
            for _ in range(250):
                if path.is_socket(): break
                assert proc.poll() is None
                time.sleep(.02)
            assert path.is_socket()
            with socket.socket(socket.AF_UNIX) as a, socket.socket(socket.AF_UNIX) as b:
                for client in (a,b):
                    client.settimeout(3)
                    client.connect(str(path))
                exercise(a)
                exercise(b)
            with socket.socket(socket.AF_UNIX) as c:
                c.settimeout(3)
                c.connect(str(path))
                exercise(c)
            assert proc.poll() is None
        finally:
            proc.terminate()
            proc.wait(timeout=3)
    print('ELVORA_DE_FOUNDATION_OK')


if __name__=='__main__':
    main(sys.argv[1])
