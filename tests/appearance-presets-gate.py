from pathlib import Path
import sys
import xml.etree.ElementTree as ET
sys.path.insert(0, str(Path("image/ubuntu").resolve()))
from elvora_appearance_presets import PRESETS
schema = ET.parse("image/ubuntu/extensions/elvora-launcher@nexora-tech26/schemas/org.gnome.shell.extensions.elvora-taskbar.gschema.xml")
keys = {key.attrib["name"]: key for key in schema.findall(".//key")}
expected = {"icon-size", "icon-spacing", "island-spacing", "corner-radius", "opacity", "blur-strength", "blur", "animations", "hover-zoom"}
assert len(PRESETS) == 4
for name, profile in PRESETS.items():
    assert set(profile["taskbar"]) == expected, name
    assert type(profile["shell_blur"]) is bool
    for key, value in profile["taskbar"].items():
        spec = keys[key]
        if spec.attrib["type"] == "i":
            bounds = spec.find("range").attrib
            assert type(value) is int and int(bounds["min"]) <= value <= int(bounds["max"])
        else:
            assert spec.attrib["type"] == "b" and type(value) is bool
assert PRESETS["Classic"]["taskbar"]["opacity"] == 100
assert PRESETS["Frosted Glass"]["taskbar"]["blur-strength"] > PRESETS["Material"]["taskbar"]["blur-strength"]
print("ELVORA_APPEARANCE_PRESETS_GATE_OK")
