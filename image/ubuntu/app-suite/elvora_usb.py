"""Hybrid ISO writer. Only UDisks may grant access to the selected block device."""
import fcntl
import json
import os
from pathlib import Path
import re
import stat
import struct
import subprocess


def eligible(d):
    def idle(node):
        return (node.get('ro') is False and isinstance(node.get('mountpoints'),list)
                and not any(node['mountpoints'])
                and all(c.get('type')=='part' and idle(c) for c in node.get('children',[])))
    return (d.get('type')=='disk' and d.get('tran')=='usb' and d.get('rm') is True
            and re.fullmatch('sd[a-z]+',d.get('kname','')) and d.get('size',0)>0 and idle(d))


def devices():
    data=subprocess.check_output(['lsblk','-Jb','-o',
        'NAME,KNAME,MAJ:MIN,TYPE,TRAN,RM,RO,SIZE,MODEL,SERIAL,MOUNTPOINTS'],timeout=8)
    result=[]
    for d in json.loads(data)['blockdevices']:
        if eligible(d):
            try:
                seq=int((Path('/sys/class/block')/d['kname']/'diskseq').read_text())
            except (OSError,ValueError):
                continue
            result.append((d['kname'],d['maj:min'],seq,d['size'],d['model'],d['serial']))
    return result


def inspect_iso(fd):
    s=os.fstat(fd)
    if (not stat.S_ISREG(s.st_mode) or s.st_size%2048 or
            os.pread(fd,2,510)!=bytes.fromhex('55aa') or
            os.pread(fd,7,32768)!=bytes.fromhex('01434430303101')):
        raise ValueError('Choose a hybrid ISO with a boot sector.')
    return s.st_dev,s.st_ino,s.st_size,s.st_mtime_ns,s.st_ctime_ns


def open_target(name):
    from gi.repository import Gio,GLib
    bus=Gio.bus_get_sync(Gio.BusType.SYSTEM,None)
    reply,fds=bus.call_with_unix_fd_list_sync('org.freedesktop.UDisks2',
        '/org/freedesktop/UDisks2/block_devices/'+name,'org.freedesktop.UDisks2.Block',
        'OpenDevice',GLib.Variant('(sa{sv})',('rw',{'flags':GLib.Variant('i',os.O_EXCL)})),
        GLib.VariantType.new('(h)'),Gio.DBusCallFlags.NONE,120000,None,None)
    return fds.get(reply.unpack()[0])


def transfer(src,dst,size,progress):
    chunk=4*1024*1024
    for verify in (False,True):
        for offset in range(0,size,chunk):
            length=min(chunk,size-offset)
            block=os.pread(src,length,offset)
            if len(block)!=length:
                raise IOError('Incomplete ISO read')
            if verify:
                if os.pread(dst,length,offset)!=block:
                    raise IOError('USB verification failed')
            elif os.pwrite(dst,block,offset)!=length:
                raise IOError('Incomplete USB write')
            progress(verify,(offset+length)/size)
        if not verify:
            os.fsync(dst)
            os.posix_fadvise(dst,0,size,os.POSIX_FADV_DONTNEED)


def write_iso(path,stamp,target,progress):
    if target not in devices() or stamp[2]>target[3]:
        raise ValueError('Refresh and select an available USB drive with enough space.')
    src=os.open(path,os.O_RDONLY|os.O_NONBLOCK|os.O_NOFOLLOW)
    try:
        if inspect_iso(src)!=stamp:
            raise ValueError('ISO changed. Choose it again.')
        dst=open_target(target[0])
        try:
            s=os.fstat(dst)
            if not stat.S_ISBLK(s.st_mode) or f'{os.major(s.st_rdev)}:{os.minor(s.st_rdev)}'!=target[1]:
                raise ValueError('Unexpected device')
            # Linux BLKGETDISKSEQ and BLKGETSIZE64 on amd64 and arm64.
            seq,size=[struct.unpack('Q',fcntl.ioctl(dst,cmd,bytes(8)))[0]
                      for cmd in (0x80081280,0x80081272)]
            if (seq,size)!=target[2:4] or target not in devices() or inspect_iso(src)!=stamp:
                raise ValueError('Drive or image changed. Refresh and retry.')
            transfer(src,dst,stamp[2],progress)
            if inspect_iso(src)!=stamp:
                raise ValueError('Image changed during writing. Do not boot this drive.')
        finally:
            os.close(dst)
    finally:
        os.close(src)
