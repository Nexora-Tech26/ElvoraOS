#!/usr/bin/env python3
"""Move reviewed Orbit 1.1.4's menu buttons from left to center."""
from pathlib import Path
import sys

path = Path(sys.argv[1]) / "panelBar.js"
s = path.read_text()
assert s.count("Main.panel._leftBox") == 1
assert s.count("'left'") == 1
s = s.replace("_leftBox", "_centerBox").replace("'left'", "'center'")
# Center island has no Activities anchor. A new menu run starts at index zero.
start = s.index("\tconst activities =")
end = s.index("\n}", start)
s = s[:start] + "\treturn {index: 0, hasAppName: false};" + s[end:]
path.write_text(s)
