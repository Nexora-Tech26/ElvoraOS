#!/usr/bin/env python3
"""Validate and apply ordered upstream patches to a clean source checkout."""
import argparse,json,pathlib,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--component",choices=["gnome-shell","mutter","gtk","libadwaita","apps","settings","calculator","clocks","weather","calendar","contacts","gallery"])
    p.add_argument("--source",type=pathlib.Path)
    p.add_argument("--apply",action="store_true")
    a=p.parse_args()
    manifest=json.loads((ROOT/"patches/manifest.json").read_text())
    seen=set()
    for component,entries in manifest.items():
        for entry in entries:
            path=(ROOT/"patches"/entry["file"]).resolve()
            if not path.is_relative_to(ROOT/"patches") or not path.is_file() or path in seen:
                raise SystemExit("Invalid or duplicate patch: "+str(path))
            seen.add(path)
            if not entry.get("revision") or not entry.get("license"):
                raise SystemExit("Missing revision or license")
            subprocess.run(["git","apply","--stat",str(path)],check=True,stdout=subprocess.DEVNULL)
    if a.component:
        if not a.source: p.error("--source required")
        source=a.source.resolve()
        if subprocess.check_output(["git","status","--porcelain"],cwd=source,text=True).strip():
            raise SystemExit("Source checkout must be clean")
        entries=manifest[a.component]
        if not entries: raise SystemExit("No patches registered for "+a.component)
        head=subprocess.check_output(["git","rev-parse","HEAD"],cwd=source,text=True).strip()
        for e in entries:
            if e["revision"]!=head:raise SystemExit("Upstream revision mismatch")
        paths=[str(ROOT/"patches"/e["file"]) for e in entries]
        subprocess.run(["git","apply","--check",*paths],cwd=source,check=True)
        if a.apply:subprocess.run(["git","apply",*paths],cwd=source,check=True)
    elif a.apply:p.error("--apply requires --component and --source")
    print("Validated",len(seen),"registered patches")
if __name__=="__main__":main()

