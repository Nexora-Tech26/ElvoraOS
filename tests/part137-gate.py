from pathlib import Path
import re
import runpy
import sys

def verify(old,new,app):
    pattern=rb'<style><class name="elvora-'+app.encode()+rb'-([a-z]+)"/></style>'
    roles=set(re.findall(pattern,new))
    assert {b'new',b'menu'} <= roles, roles
    assert re.sub(pattern,b'',new)==old, 'Functional UI changes detected'

if len(sys.argv)==4:
    verify(Path(sys.argv[1]).read_bytes(),Path(sys.argv[2]).read_bytes(),sys.argv[3])
else:
    transform=runpy.run_path('build/editor-controls.py')['transform']
    for name,app in [('EditorWindow','editor'),('KgxWindow','console')]:
        old=f"""<interface><template class="{name}"><object class="GtkButton">
        <property name="icon-name">tab-new-symbolic</property>
        <property name="action-name">win.new-tab</property>
        <style><class name="flat"/></style></object><object class="GtkMenuButton">
        <property name="icon-name">open-menu-symbolic</property></object></template></interface>""".encode()
        verify(old,transform(old),app)
        assert '.elvora-'+app+'-new' in Path('image/ubuntu/material-expressive/gtk4.css').read_text()
print('ELVORA_EDITOR_CONTROLS_OK')
