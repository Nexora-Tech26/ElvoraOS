"""Conservative cleanup of old freedesktop thumbnails and interrupted writes."""
from contextlib import contextmanager, ExitStack
import os
from pathlib import Path
import re
import stat
import time

FOLDERS=('normal','large','x-large','xx-large','fail/gnome-thumbnail-factory')
RULES={
    'Cached thumbnails': (30,re.compile(r'[a-f0-9]{32}\.png')),
    'Temporary thumbnail files': (7,re.compile(r'[a-f0-9]{32}\.png\.[A-Za-z0-9]{6}')),
}


@contextmanager
def directory(root,folder):
    # Anchor every lookup to an open directory, including during removal.
    with ExitStack() as stack:
        fd=None
        for part in (root,'thumbnails',*folder.split('/')):
            fd=os.open(part,os.O_RDONLY|os.O_DIRECTORY|os.O_NOFOLLOW,dir_fd=fd)
            stack.callback(os.close,fd)
            if os.fstat(fd).st_uid!=os.getuid():
                raise PermissionError
        yield fd


def fingerprint(fd,name,cutoff):
    info=os.stat(name,dir_fd=fd,follow_symlinks=False)
    if (stat.S_ISREG(info.st_mode) and info.st_uid==os.getuid()
            and info.st_nlink==1 and info.st_mtime<cutoff):
        return (info.st_dev,info.st_ino,info.st_ctime_ns,info.st_mtime_ns,
                info.st_size,info.st_blocks*512)


def scan():
    root=Path(os.getenv('XDG_CACHE_HOME',''))
    if not root.is_absolute():
        root=Path.home()/'.cache'
    result={key:{} for key in RULES}
    errors=0
    now=time.time()
    for folder in FOLDERS:
        try:
            with directory(root,folder) as fd:
                for name in os.listdir(fd):
                    for key,(days,pattern) in RULES.items():
                        if pattern.fullmatch(name):
                            try:
                                stamp=fingerprint(fd,name,now-days*86400)
                                if stamp:
                                    result[key][folder,name]=stamp
                            except OSError:
                                errors+=1
        except FileNotFoundError:
            continue
        except OSError:
            errors+=1
    return root,result,errors


def remove(root,selected):
    count=total=0
    for key,entries in selected.items():
        days,pattern=RULES[key]
        for folder in FOLDERS:
            batch=[(name,s) for (d,name),s in entries.items() if d==folder and pattern.fullmatch(name)]
            if not batch:
                continue
            try:
                with directory(root,folder) as fd:
                    for name,stamp in batch:
                        try:
                            if stamp and fingerprint(fd,name,time.time()-days*86400)==stamp:
                                os.unlink(name,dir_fd=fd)
                                count+=1
                                total+=stamp[-1]
                        except OSError:
                            continue
            except OSError:
                continue
    return count,total
