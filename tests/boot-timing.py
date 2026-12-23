"""Measure guest kernel startup to live root, excluding firmware and login."""
import json
import re
import sys
from pathlib import Path

MODES={'amd64':['bios','uefi-cd','uefi-disk','secure-boot'],'arm64':['arm64']}

def collect(arch,folder):
    result={}
    for mode in MODES[arch]:
        log=(folder/f'boot-{mode}-serial.log').read_text(errors='replace')
        match=re.search(r'ELVORA_ROOT_UPTIME_S=(\d+(?:\.\d+)?)\s',log)
        if not match or 'ELVORA_LIVE_ROOT_OK' not in log[match.end():]:
            raise ValueError(f'Missing live root measurement for {mode}')
        result[mode]=float(match[1])
    return {'architecture':arch,'kernel_to_live_root_seconds':result}

if __name__=='__main__':
    print(json.dumps(collect(sys.argv[1],Path.cwd()),indent=2))
