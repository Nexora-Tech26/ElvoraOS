import argparse
import json
from pathlib import Path

def validate(data, release=False):
    errors = []
    entries = data.get("components")
    if not isinstance(entries, list) or not entries:
        return ["empty or invalid component inventory"]
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict):
            errors.append("invalid component entry")
            continue
        name = entry.get("name")
        if not isinstance(name, str) or not name.strip() or name in seen:
            errors.append("missing or duplicate component name")
            continue
        seen.add(name)
        status = entry.get("status")
        if status not in ("pending", "reviewed"):
            errors.append(f"{name}: invalid status")
        if release and status != "reviewed":
            errors.append(f"{name}: review pending")
        if status == "reviewed":
            for key in ("version", "license", "source", "obligations", "evidence"):
                value = entry.get(key)
                if not isinstance(value, str) or not value.strip() or value.upper() in ("UNKNOWN", "NOASSERTION", "NONE"):
                    errors.append(f"{name}: missing {key}")
    return errors

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("register", type=Path)
    parser.add_argument("--release", action="store_true")
    args = parser.parse_args()
    errors = validate(json.loads(args.register.read_text()), args.release)
    for error in errors:
        print(error)
    raise SystemExit(bool(errors))
