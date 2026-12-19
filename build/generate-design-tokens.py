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
    radius=t["geometry"]["inner_radius"]
    outer=t["geometry"]["outer_radius"]
    for role in ("background","inset","surface","frame","floating"):
        css+=f".elvora-{role} {{ background-color: {p[role]}; color: {p['text']}; border-radius: {radius}px; }}\n"
    css+=f".elvora-inset-frame {{ background-color: {p['frame']}; border-radius: {outer}px; }}\n"
    css+=".elvora-inset { box-shadow: inset 0 2px 5px alpha(black,0.22); }\n"
    css+=".elvora-floating { box-shadow: 0 4px 12px alpha(black,0.22); }\n"
    css+=".elvora-window-header windowcontrols button { min-width: 28px; min-height: 28px; padding: 0; border-radius: 999px; transition: background-color 150ms ease, box-shadow 150ms ease; }\n"
    css+=".elvora-window-header windowcontrols button.minimize { background-color: alpha(@window_fg_color,0.12); }\n"
    css+=".elvora-window-header windowcontrols button.close { background-color: #b32636; color: white; }\n"
    css+=".elvora-window-header windowcontrols button.minimize:hover { background-color: alpha(@window_fg_color,0.24); }\n"
    css+=".elvora-window-header windowcontrols button.close:hover { background-color: #cf394a; }\n"
    css+=".elvora-window-header windowcontrols button:active { box-shadow: inset 0 2px 4px alpha(black,0.3); }\n"
    css+=".elvora-material-button { min-height: 36px; padding: 4px 16px; border-radius: 999px; transition: background-color 150ms ease, border-radius 150ms ease; }\n.elvora-button-filled { background: @accent_bg_color; color: @accent_fg_color; }\n.elvora-button-tonal { background: alpha(@accent_color,0.18); color: @window_fg_color; }\n.elvora-button-outlined { background: transparent; border: 1px solid alpha(@window_fg_color,0.45); }\n.elvora-button-text { background: transparent; color: @accent_color; }\n.elvora-button-icon { min-width: 36px; padding: 4px; background: transparent; }\n.elvora-material-button:hover { box-shadow: inset 0 0 0 100px alpha(@window_fg_color,0.08); }\n.elvora-material-button:active { border-radius: 12px; }\n.elvora-material-button:focus-visible { outline: 2px solid @accent_color; outline-offset: 2px; }\n.elvora-connected-buttons button { border-radius: 8px; }\n.elvora-connected-buttons button:first-child { border-top-left-radius: 20px; border-bottom-left-radius: 20px; }\n.elvora-connected-buttons button:last-child { border-top-right-radius: 20px; border-bottom-right-radius: 20px; }\n.elvora-connected-buttons button:checked { background: @accent_bg_color; color: @accent_fg_color; }\n"
    css+=".elvora-material-input { min-height: 40px; border-radius: 16px; padding: 4px 12px; }\n.elvora-material-input:focus-within { outline: 2px solid @accent_color; }\n.elvora-material-input.error { outline: 2px solid #d34b58; }\n.elvora-input-error { color: #d34b58; }\n.elvora-material-check check { border-radius: 6px; }\n.elvora-material-slider trough { min-height: 8px; border-radius: 999px; }\n.elvora-material-slider highlight { background-color: @accent_bg_color; border-radius: 999px; }\n"
    css+=".elvora-material-list { border-radius: 16px; }\n.elvora-material-list row { min-height: 48px; padding: 4px 8px; transition: background-color 150ms ease; }\n.elvora-material-list row:selected { background-color: alpha(@accent_color,0.22); color: @window_fg_color; }\n.elvora-material-list row:focus-visible { outline: 2px solid @accent_color; outline-offset: -2px; }\n"
    css+=".elvora-material-dialog { border-radius: 22px; }\n.elvora-material-menu > contents { border-radius: 16px; padding: 6px; }\n"
    (out/(mode+".css")).write_text(css)
(out/"design.json").write_text(json.dumps(t,indent=2)+"\n")
