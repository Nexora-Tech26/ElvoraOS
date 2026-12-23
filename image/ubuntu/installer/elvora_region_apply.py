"""Apply a validated regional selection only inside an isolated installed root."""
import json
import os
import subprocess
import sys
from pathlib import Path
from elvora_installer_model import RegionalSettings

def parse(data):
    if not isinstance(data, dict) or set(data) != {"locale", "timezone", "keyboard"}:
        raise ValueError("Invalid regional settings")
    if not all(isinstance(v, str) for v in data.values()):
        raise ValueError("Invalid regional settings")
    return RegionalSettings(**data).validate()

def apply(root, settings):
    root = Path(root).resolve()
    if os.geteuid() != 0 or root == Path("/") or not os.path.ismount(root):
        raise ValueError("Expected mounted installed root")
    if os.readlink("/proc/self/ns/mnt") == os.readlink("/proc/1/ns/mnt"):
        raise ValueError("Private mount namespace required")
    if "ID=elvora" not in (root/"usr/lib/os-release").read_text().splitlines():
        raise ValueError("Not ElvoraOS")
    settings.validate()
    locale = settings.locale
    supported = {line.split()[0] for line in (root/"usr/share/i18n/SUPPORTED").read_text().splitlines() if line.strip()}
    if locale not in supported:
        raise ValueError("Locale missing in target")
    # Use localedef directly to avoid regenerating unrelated locales.
    subprocess.run(["chroot", str(root), "localedef", "-i", locale.split(".")[0], "-f", "UTF-8", locale], check=True)
    (root/"etc/default/locale").write_text("LANG="+locale+"\n")
    (root/"etc/locale.gen").write_text(locale+" UTF-8\n")
    if not (root/"usr/share/zoneinfo"/settings.timezone).is_file():
        raise ValueError("Timezone missing in target")
    localtime = root/"etc/localtime"
    localtime.unlink(missing_ok=True)
    localtime.symlink_to("/usr/share/zoneinfo/"+settings.timezone)
    (root/"etc/timezone").write_text(settings.timezone+"\n")
    layout, _, variant = settings.keyboard.partition(":")
    (root/"etc/default/keyboard").write_text(f'XKBMODEL="pc105"\nXKBLAYOUT="{layout}"\nXKBVARIANT="{variant}"\nXKBOPTIONS=""\n')
    # GNOME input sources must follow installed keyboard, not only console.
    override = root/"usr/share/glib-2.0/schemas/99_elvora_regional.gschema.override"
    override.write_text("[org.gnome.desktop.input-sources]\nsources=[('xkb', '"+layout+("+"+variant if variant else "")+"')]\n")
    subprocess.run(["chroot",str(root),"glib-compile-schemas","--strict","/usr/share/glib-2.0/schemas"], check=True)
    if (root/"etc/default/locale").read_text().strip() != "LANG="+locale or os.readlink(localtime) != "/usr/share/zoneinfo/"+settings.timezone:
        raise RuntimeError("Regional configuration verification failed")
    print("ELVORA_INSTALL_REGION_OK")

if __name__ == "__main__":
    try:
        apply(sys.argv[1], parse(json.loads(Path(sys.argv[2]).read_text())))
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError):
        raise SystemExit("REGIONAL_CONFIGURATION_FAILED")
