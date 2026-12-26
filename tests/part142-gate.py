"""Combine independent build results. An absent check never counts as success."""
import json
import os
from pathlib import Path
import runpy
import sys
import tempfile

budget = runpy.run_path(str(Path(__file__).with_name('iso-budget-gate.py')))['report']
PART=int(next(line.split('=')[1] for line in (Path(__file__).resolve().parents[1]/'build/ubuntu-live.sh').read_text().splitlines() if line.startswith('part=')))
common = ('preflight','visual','build','boot')
amd = ('plain','encrypted','budget')


def evaluate(out, arch, outcomes):
    if arch not in ('amd64','arm64'):
        raise ValueError(arch)
    iso = out / f'ElvoraOS-Part{PART}-{arch.upper()}.iso'
    size = iso.stat().st_size if iso.is_file() else 0
    checks = {key:outcomes.get(key,'missing') for key in common+amd}
    def marker(file, value):
        path=out/file
        return path.is_file() and value in path.read_text(errors='replace').splitlines()
    evidence = {
        'iso':size>0,
        'shell':marker('shell-extension-gate.txt','ELVORA_SHELL_EXTENSION_GATE_OK'),
        'applications':marker('native-apps.txt','ELVORA_NATIVE_APPS_OK '+arch),
        'first_boot':marker('oobe-gui-gate.txt','ELVORA_OOBE_GUI_OK'),
        'gallery':marker('component-gallery-gate.txt','ELVORA_COMPONENT_GALLERY_GUI_OK'),
    }
    limit=None
    if arch=='amd64':
        evidence['plain_login']=marker('installer-engine-gate.txt','ELVORA_INSTALLED_VM_BOOT_OK')
        evidence['recovery_login']=marker('installer-encryption-gate.txt','ELVORA_INSTALLED_ENCRYPTED_VM_BOOT_OK')
        if size:
            limit=budget(size)
        evidence['size']=bool(limit and limit['target_met'])
    else:
        for key in amd:
            checks[key]='not applicable'
    passed=all(checks[k]=='success' for k in common+(amd if arch=='amd64' else ())) and all(evidence.values())
    return dict(part=PART,architecture=arch,commit=os.getenv('GITHUB_SHA'),checks=checks,
                evidence=evidence,iso_bytes=size or None,amd64_budget=limit,passed=passed)


def test():
    with tempfile.TemporaryDirectory() as tmp:
        out=Path(tmp)
        states=dict.fromkeys(common+amd,'success')
        assert not evaluate(out,'amd64',states)['passed']
        for filename,token in [('shell-extension','SHELL_EXTENSION_GATE'),('oobe-gui','OOBE_GUI'),
                               ('component-gallery','COMPONENT_GALLERY_GUI'),('installer-engine','INSTALLED_VM_BOOT'),
                               ('installer-encryption','INSTALLED_ENCRYPTED_VM_BOOT')]:
            (out/(filename+'-gate.txt')).write_text('ELVORA_'+token+'_OK\n')
        for arch in ('amd64','arm64'):
            image=out/f'ElvoraOS-Part{PART}-{arch.upper()}.iso'
            image.write_bytes(b'fixture')
            (out/'native-apps.txt').write_text('ELVORA_NATIVE_APPS_OK '+arch)
            assert evaluate(out,arch,states)['passed']
            for key in common+(amd if arch=='amd64' else ()):
                assert not evaluate(out,arch,{**states,key:'skipped'})['passed']
            if arch=='amd64':
                with image.open('wb') as stream:
                    stream.truncate(budget(1)['target_max_bytes']+1)
                assert not evaluate(out,arch,states)['passed']
            (out/'native-apps.txt').unlink()
            assert not evaluate(out,arch,states)['passed']
    print('ELVORA_REDESIGN_GATE_OK')


if __name__=='__main__':
    if len(sys.argv)==1:
        test()
    else:
        folder=Path(sys.argv[1])
        folder.mkdir(exist_ok=True)
        report=evaluate(folder,os.environ['ELVORA_ARCH'],dict(arg.split('=',1) for arg in sys.argv[2:]))
        (folder/'redesign-report.json').write_text(json.dumps(report,indent=2)+'\n')
        lines=[f'## Elvora Material Expressive · Part {PART}','', '| Check | Result |','|---|---|']
        for key,value in {**report['checks'],**report['evidence']}.items():
            lines.append(f'| {key} | {value} |')
        lines.append('Finished ISO size in bytes — '+str(report['iso_bytes'] or 'unavailable'))
        with open(os.environ['GITHUB_STEP_SUMMARY'],'a') as summary:
            print('\n'.join(lines),file=summary)
        sys.exit(0 if report['passed'] else 1)
