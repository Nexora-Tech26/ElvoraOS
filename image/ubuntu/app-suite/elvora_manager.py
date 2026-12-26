"""Small read-only snapshots, independent of GTK and user files."""
from pathlib import Path
import platform
import shutil

TOOLS = (
    ("System Monitor", "View processes and resource usage", "utilities-system-monitor-symbolic", ("gnome-system-monitor",)),
    ("Disks", "Inspect drives and partitions", "drive-harddisk-symbolic", ("gnome-disks",)),
    ("Power", "Battery, sleep and power profiles", "battery-symbolic", ("gnome-control-center","power")),
    ("Network", "Connections and network settings", "network-wired-symbolic", ("gnome-control-center","network")),
    ("Appearance", "Wallpaper, effects and sounds", "preferences-desktop-theme-symbolic", ("elvora-appearance",)),
    ("Utilities", "Hardware, checksums and file comparison", "applications-utilities-symbolic", ("elvora-utilities",)),
)


def cpu_times(text):
    fields=text.splitlines()[0].split()
    if fields[0]!='cpu' or len(fields)<5:
        raise ValueError('Missing CPU counters')
    counters=list(map(int,fields[1:9]))  # guest time is already in user/nice
    return sum(counters),sum(counters[3:5])


def utilization(previous,current):
    if not previous or not current:
        return None
    elapsed=current[0]-previous[0]
    idle=current[1]-previous[1]
    if elapsed<=0 or not 0<=idle<=elapsed:
        return None
    return (elapsed-idle)/elapsed


def memory(text):
    values={}
    for line in text.splitlines():
        key,_,rest=line.partition(':')
        if key in ('MemTotal','MemAvailable'):
            values[key]=int(rest.split()[0])*1024
    total=values['MemTotal']
    free=values['MemAvailable']
    if not 0<=free<=total or not total:
        raise ValueError('Invalid memory counters')
    return total-free,total


def snapshot(proc=Path('/proc'), disk=shutil.disk_usage):
    def optional(fn):
        try:
            return fn()
        except (OSError,ValueError,KeyError,IndexError):
            return None
    def storage():
        info=disk('/')
        return (info.used,info.total) if info.total else None
    return dict(cpu=optional(lambda:cpu_times((proc/'stat').read_text())),
                ram=optional(lambda:memory((proc/'meminfo').read_text())),
                disk=optional(storage),
                uptime=optional(lambda:int(float((proc/'uptime').read_text().split()[0]))),
                kernel=platform.release(),arch=platform.machine())
