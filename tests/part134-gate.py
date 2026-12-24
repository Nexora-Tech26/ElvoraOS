from pathlib import Path
import sys
components = {'calendar': ('calendar','dates','toggle'), 'contacts': ('people','find','add','edit')}
if len(sys.argv)==4:
    app,original,patched=sys.argv[1:]
    def functional(path):
        return [s.strip() for s in Path(path).read_text().splitlines()
                if not s.strip().startswith(('default-width:', 'sidebar-width-fraction:', 'max-sidebar-width:', 'styles ["elvora-', '"elvora-calendar"'))]
    assert functional(original)==functional(patched), app
    for name in components[app]:
        assert '"elvora-'+name+'"' in Path(patched).read_text()
else:
    for app,names in components.items():
        patch=Path('patches',app,'50-layout.patch').read_text()
        for name in names:
            assert '"elvora-'+name+'"' in patch and '.elvora-'+name in patch
        assert ':focus-visible' in patch and 'var(--accent-fg-color)' in patch
print('ELVORA_CALENDAR_CONTACTS_OK')
