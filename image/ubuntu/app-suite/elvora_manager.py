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


def hardware(sysroot=Path('/sys'), proc=Path('/proc')):
    """Return display rows only. Never include machine IDs, addresses or serials."""
    import elvora_tools
    info=elvora_tools.inventory(sysroot)
    def read(path):
        try:
            return path.read_text(errors='replace').strip()
        except OSError:
            return ''
    fields={}
    for line in read(proc/'cpuinfo').splitlines():
        key,sep,value=line.partition(':')
        if sep:
            fields.setdefault(key.strip(),value.strip())
    cpu=fields.get('model name') or fields.get('Hardware') or platform.machine()
    machine=read(sysroot/'devices/virtual/dmi/id/product_name') or read(sysroot/'firmware/devicetree/base/model').strip('\0')
    system=[('Computer',machine or 'Model unavailable'),('Processor',cpu)]
    graphics=[]
    checks=[]
    for device in info['devices']:
        if device['kind']!='Graphics':
            continue
        label=device['vendor']+' · '+(device['pci_id'] or 'PCI ID unavailable')
        driver=device['driver']
        graphics.append((label,'Kernel driver · '+driver if driver else 'No bound driver detected'))
        if not driver:
            checks.append(('Check graphics driver',label+' · Open Additional Drivers to review available options.'))
    if not graphics:
        graphics.append(('Graphics','No PCI graphics adapter reported. Some virtual and ARM devices use other interfaces.'))
    temps=[(f"{item['sensor']} · {item['label']}",f"{item['celsius']:.1f} °C")
           for item in info['temperatures']]
    if not temps:
        temps=[('Sensors','No readable hardware temperature sensors')]
    checks.append(('Secure Boot',{True:'Enabled',False:'Disabled',None:'Unknown'}[info['secure_boot']]))
    checks.append(('Network interfaces',str(len(info['network']))))
    checks.append(('Bluetooth controllers',str(info['bluetooth_controllers'])))
    missing=[name for name,available in info['tools'].items() if not available]
    checks.append(('Diagnostic tools','Unavailable · '+', '.join(missing) if missing else 'All detected'))
    return {'System':system,'Graphics':graphics,'Temperatures':temps,'Diagnostics':checks}


PROFILES = {
    'power-saver': ('Power Saver', 'Reduce power consumption'),
    'balanced': ('Balanced', 'Balance performance and battery life'),
    'performance': ('Performance', 'Prioritize speed over energy savings'),
}


def profile_state(properties):
    items=properties.get('Profiles') or []
    offered={item.get('Profile') for item in items if isinstance(item,dict)}
    active=properties.get('ActiveProfile')
    return {key:key==active for key in PROFILES if key in offered}


def battery_summary(properties):
    if not properties:
        return 'Battery information unavailable',None
    if not properties.get('IsPresent'):
        return 'No battery detected',None
    level=properties.get('Percentage')
    if not isinstance(level,(float,int)) or not 0<=level<=100:
        return 'Charge level unavailable',None
    state=properties.get('State')
    status={1:'Charging',2:'Discharging',3:'Empty',4:'Fully charged',
            5:'Waiting to charge',6:'Waiting to discharge'}.get(state,'State unknown')
    seconds=properties.get({1:'TimeToFull',2:'TimeToEmpty'}.get(state))
    if isinstance(seconds,int) and seconds>=60:
        suffix='until full' if state==1 else 'remaining'
        status+=f' · About {seconds//3600} h {seconds//60%60} min {suffix}'
    return f'{level:.0f}% · {status}',level/100


def volumes(entries):
    """Report each local mount separately, without summing shared storage."""
    result=[]
    for item in entries:
        target=item.get('target')
        source=item.get('source') or ''
        fs=item.get('fstype') or ''
        if not target or (target!='/' and (not source.startswith('/dev/')
                or source.startswith('/dev/loop') or fs in ('squashfs','iso9660'))):
            continue
        description=f'{source} · {fs}'
        readonly='ro' in (item.get('vfs-options') or '').split(',')
        if readonly:
            description+=' · Read-only'
        try:
            total,used,free=(int(item[k]) for k in ('size','used','avail'))
            if not (total>0 and 0<=used<=total and 0<=free<=total):
                raise ValueError
        except (KeyError,ValueError,TypeError):
            result.append((target,description+' · Usage unavailable',None))
            continue
        def size(n):
            return f'{n/2**30:.1f} GiB' if n>=2**30 else f'{n/2**20:.1f} MiB'
        description+=f'\n{size(used)} used of {size(total)} · {size(free)} available'
        if not readonly and free*10<=total:
            description+=' · Low space'
        result.append((target,description,used/total))
    return sorted(result,key=lambda r:r[0])


def storage():
    import json
    import subprocess
    try:
        output=subprocess.check_output(
            ['findmnt','--json','--bytes','--list','--df','--output',
             'SOURCE,TARGET,FSTYPE,SIZE,USED,AVAIL,VFS-OPTIONS'],
            timeout=5,stderr=subprocess.DEVNULL)
        return volumes(json.loads(output)['filesystems'])
    except (OSError,subprocess.SubprocessError,ValueError,TypeError,KeyError,AttributeError):
        return None
