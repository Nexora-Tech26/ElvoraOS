from pathlib import Path
import subprocess
import os
import tempfile

root=Path('image/ubuntu/fonts').resolve()
with tempfile.TemporaryDirectory() as tmp:
    conf=Path(tmp)/'fonts.conf'
    conf.write_text(f'<fontconfig><dir>{root}</dir><cachedir>{tmp}</cachedir>'
                    f'<include>{root}/00-elvora.conf</include></fontconfig>')
    env=dict(os.environ,FONTCONFIG_FILE=str(conf))
    for pattern in [r'sans\-serif:lang=pl','serif:lang=en',r'system\-ui','monospace']:
        for style in ('Regular','Bold'):
            result=subprocess.check_output(['fc-match','-f','%{family}|%{style}|%{lang}|%{spacing}',
                                            pattern+':style='+style],env=env,text=True)
            family,weight,*langs,spacing=result.split("|")
            mono=pattern=='monospace'
            assert family==('Elvora Pixel Mono' if mono else 'Elvora Pixel'),result
            assert 'pl' in langs and weight==style,result
            if mono:
                assert spacing=='100'
print('ELVORA_FONTS_OK')
