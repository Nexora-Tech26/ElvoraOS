#!/usr/bin/env python3
import json,pathlib,re,sys
root=pathlib.Path(__file__).resolve().parents[1]
t=json.loads((root/"ui/tokens/design.json").read_text())
out=pathlib.Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
for mode in ("dark","light"):
    p=t[mode]
    for v in p.values():
        if not re.fullmatch(r"#[0-9a-fA-F]{6}",v):raise ValueError(v)
    names={"window_bg_color":"background","window_fg_color":"text","view_bg_color":"surface","view_fg_color":"text","headerbar_bg_color":"frame","headerbar_fg_color":"text","accent_color":"accent","accent_bg_color":"accent"}
    css="/* Generated Elvora palette */\n"+"".join("@define-color "+name+" "+p[key]+";\n" for name,key in names.items())
    (out/(mode+".css")).write_text(css)
(out/"design.json").write_text(json.dumps(t,indent=2)+"\n")
