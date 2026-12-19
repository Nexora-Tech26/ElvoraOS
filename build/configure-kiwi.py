#!/usr/bin/env python3
"""Add a provisional Elvora menu glyph and product labels to the pinned release."""
import json
import shutil
import sys
from pathlib import Path

stage = Path(sys.argv[1])
glyph = Path(sys.argv[2])
icons_path = stage / "src/icons.json"
icons = json.loads(icons_path.read_text())
assert len(icons) == 19 and [item["idx"] for item in icons] == list(range(19))
icons.append({"idx": 19, "title": "Elvora", "path": "/icons/elvora-menu-symbolic.svg"})
shutil.copyfile(glyph, stage / "icons/elvora-menu-symbolic.svg")
icons_path.write_text(json.dumps(icons, indent=2) + "\n")

layout_path = stage / "src/menulayout.json"
layout = json.loads(layout_path.read_text())
about = [item for item in layout if item.get("cmds") == ["about-this-pc"]]
store = [item for item in layout if item.get("commandSettingKey") == "app-store-command"]
assert len(about) == len(store) == 1
about[0]["title"] = "About ElvoraOS"
store[0]["title"] = "Software Center"
layout_path.write_text(json.dumps(layout, indent=2) + "\n")
