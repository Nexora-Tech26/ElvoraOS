"""Verify installed packages after the final ISO trim, inside the target root."""
import subprocess
import sys
import shutil

PACKAGES = ('firefox', 'libreoffice-writer', 'libreoffice-calc', 'libreoffice-impress',
            'libreoffice-gtk3', 'gnome-console', 'gnome-text-editor', 'gnome-system-monitor',
            'gnome-disk-utility', 'gnome-characters', 'gnome-maps', 'loupe')


def check(arch, records):
    if arch not in ('amd64','arm64'):
        raise ValueError(arch)
    present=set()
    for line in records.splitlines():
        name,platform,status=line.split('|')
        if platform not in ('all',arch) or status!='installed':
            raise ValueError(line)
        present.add(name)
    if present!=set(PACKAGES):
        raise ValueError(sorted(set(PACKAGES)^present))


if __name__=='__main__':
    data=subprocess.check_output(['dpkg-query','-W',
        '-f=${Package}|${Architecture}|${db:Status-Status}\\n',*PACKAGES],text=True)
    check(sys.argv[1],data)
    for command in ('firefox','libreoffice','gnome-text-editor','kgx','gnome-disks',
                    'elvora-appearance','elvora-manager','elvora-utilities','elvora-installer','elvora-welcome'):
        if not shutil.which(command):
            raise SystemExit('Missing executable: '+command)
    print(data,end='')
    print('ELVORA_NATIVE_APPS_OK',sys.argv[1])
