#!/usr/bin/env python3
import runpy
from pathlib import Path
import json

root = Path(__file__).resolve().parents[1]
evaluate = runpy.run_path(str(root / "image/ubuntu/elvora-diagnostics"))["evaluate"]
manifest = json.loads((root / "image/ubuntu/shell-extensions.json").read_text())
items = manifest["extensions"]
installed = {i["uuid"]: {"uuid": i["uuid"], "version": i["version"], "shell-version": ["50"]} for i in items}
enabled = [i["uuid"] for i in items if i["enabled_by_default"]]
taskbar = "elvora-launcher@nexora-tech26"
dock = "dash-to-dock@micxgx.gmail.com"
runtime = {u: {"state": 1} for u in enabled}
def codes(report):
    return {f["code"] for f in report["findings"]}
assert evaluate(manifest, installed, enabled, [], False)["summary"] == {"errors":0,"warnings":0}
assert evaluate(manifest, installed, enabled, [], False, runtime)["runtime_checked"]
assert "possible-duplicate-dock" in codes(evaluate(manifest, installed, enabled+[dock], [], False))
assert "possible-duplicate-dock" not in codes(evaluate(manifest, installed, enabled+[dock], [], False, runtime))
assert "possible-duplicate-dock" in codes(evaluate(manifest, installed, enabled+[dock], [], False, {**runtime,dock:{"state":1}}))
assert "shell-error" in codes(evaluate(manifest, installed, enabled, [], False, {**runtime,taskbar:{"state":3}}))
assert "default-extension-disabled" in codes(evaluate(manifest, installed, enabled, [taskbar], False))
assert "extensions-globally-disabled" in codes(evaluate(manifest, installed, enabled, [], True))
assert "user-copy-shadows-system" in codes(evaluate(manifest, installed, enabled, [], False, shadowed=[taskbar]))
assert "missing-system-extension" in codes(evaluate(manifest, {**installed,taskbar:None}, enabled, [], False))
assert "metadata-mismatch" in codes(evaluate(manifest, {**installed,taskbar:{"version":999}}, enabled, [], False))
assert "possible-theme-overlap" in codes(evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter","apply-gtk":True}))
assert "material-theme-layer-disabled" in codes(evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter","gtk4-enabled":False}))
assert "topbar-layout-differs-from-default" in codes(evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter","bartype":"Floating"}))
for key in ("apply-menu-shell", "apply-accent-shell", "apply-menu-notif", "apply-flatpak", "transparent-panel"):
    assert "possible-theme-overlap" in codes(evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter", key:True}))
    assert evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter", key:False})["summary"] == {"errors":0,"warnings":0}
for key in ("panel-blur", "applications-blur"):
    assert "possible-blur-overlap" in codes(evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter", key:True}))
    assert evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme":"Hatter", key:False})["summary"] == {"errors":0,"warnings":0}
print("ELVORA_DIAGNOSTICS_GATE_OK")

for icons in ("BeautySolar", "Hatter", "Unknown"):
    report = evaluate(manifest, installed, enabled, [], False, appearance={"icon-theme": icons})
    assert ("icon-theme-differs-from-default" in codes(report)) == (icons == "Unknown")
