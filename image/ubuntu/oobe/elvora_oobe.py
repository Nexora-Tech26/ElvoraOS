"""First-login eligibility, settings plan and per-user completion state."""
import json
import os
import pwd
import secrets
from pathlib import Path

MARKER = Path("/etc/elvora-installed-account")
VERSION = 1

def installed_user(marker=MARKER, uid=None):
    uid = os.getuid() if uid is None else uid
    if uid < 1000 or uid == 65534:
        return False
    try:
        account = pwd.getpwuid(uid)
        return marker.read_text(encoding="utf-8").strip() == account.pw_name
    except (OSError, KeyError, UnicodeError):
        return False

def state_path():
    base = os.environ.get("XDG_STATE_HOME")
    directory = Path(base) if base and Path(base).is_absolute() else Path.home() / ".local/state"
    return directory / "elvora/oobe.json"

def completed(path):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return isinstance(data, dict) and data.get("version") == VERSION and data.get("completed") is True
    except (OSError, ValueError):
        return False

def plan(appearance, location, recent, downloads):
    if appearance not in ("dark", "light") or any(type(v) is not bool for v in (location, recent, downloads)):
        raise ValueError("Invalid welcome preferences")
    return [
        ("org.gnome.desktop.interface", "color-scheme", "s", "prefer-dark" if appearance == "dark" else "prefer-light"),
        ("org.gnome.desktop.privacy", "remember-recent-files", "b", recent),
        ("org.gnome.system.location", "enabled", "b", location),
        ("org.gnome.software", "download-updates", "b", downloads),
    ]

def save_completion(path):
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    temp = path.with_name(".oobe-" + secrets.token_hex(12))
    try:
        fd = os.open(temp, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            json.dump({"version": VERSION, "completed": True}, file)
            file.flush()
            os.fsync(file.fileno())
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)


def installation_receipt(path=Path("/etc/elvora-installation.json")):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if (not isinstance(data, dict) or set(data) != {"version", "part", "storage", "account_configured", "first_boot"}
            or data["version"] != 1 or type(data["part"]) is not int or data["part"] < 84
            or data["storage"] not in ("plain", "luks2")
            or type(data["account_configured"]) is not bool or data["first_boot"] != "welcome"):
        return None
    return data
