"""Read-only selection of Ubuntu-recommended drivers from trusted archive metadata."""
import re
import shutil
import subprocess

PACKAGE = re.compile(r"[a-z0-9][a-z0-9+.-]{0,127}")
ARCHIVES = {"resolute", "resolute-updates", "resolute-security"}
DRIVER = re.compile(r"^\s*driver\s*:\s*([a-z0-9][a-z0-9+.-]*)\s+-\s+(.*?)\s*$")

def recommended_packages(output):
    names = set()
    for line in output.splitlines():
        match = DRIVER.fullmatch(line)
        if not match:
            continue
        name, description = match.groups()
        words = description.split()
        if PACKAGE.fullmatch(name) and "recommended" in words and "distro" in words:
            names.add(name)
    return sorted(names)

def trusted_origin(origin):
    return (getattr(origin, "trusted", False) is True and
            getattr(origin, "origin", "") == "Ubuntu" and
            getattr(origin, "archive", "") in ARCHIVES and
            getattr(origin, "component", "") in {"main", "restricted", "universe", "multiverse"})

def select(output, cache):
    results = []
    for name in recommended_packages(output):
        try:
            candidate = cache[name].candidate
        except KeyError:
            candidate = None
        # Reject a candidate if any of its remote archive origins is non-Ubuntu
        # or untrusted; installed-only status entries are not remote origins.
        origins = [origin for origin in candidate.origins
                   if getattr(origin, "site", "")] if candidate else []
        if origins and all(trusted_origin(origin) for origin in origins):
            results.append({"package": name, "version": candidate.version})
    return results

def discover():
    if not shutil.which("ubuntu-drivers"):
        return {"status": "unavailable", "recommended": []}
    try:
        import apt
        cache = apt.Cache()
        if not any(cache[name].candidate and any(trusted_origin(o) for o in cache[name].candidate.origins)
                   for name in ("linux-firmware", "gnome-shell") if name in cache):
            return {"status": "refresh-package-index", "recommended": []}
        result = subprocess.run(["ubuntu-drivers", "devices"], capture_output=True,
                                text=True, timeout=30, check=False)
        if result.returncode:
            return {"status": "discovery-failed", "recommended": []}
        return {"status": "checked", "recommended": select(result.stdout, cache)}
    except (ImportError, OSError, RuntimeError, subprocess.SubprocessError):
        return {"status": "unavailable", "recommended": []}

def summary():
    report = discover()
    if report["status"] == "refresh-package-index":
        return "Refresh the signed Ubuntu package index (sudo apt update), then check again."
    if report["status"] != "checked":
        return "Driver discovery is unavailable. No package was installed."
    if not report["recommended"]:
        return "No additional verified recommended drivers found. Existing kernel drivers remain active."
    return "\n".join(["Verified Ubuntu archive recommendations:"] +
        [f"{item['package']} — {item['version']}" for item in report["recommended"]] +
        ["", "Review the package in Software or use Ubuntu's Additional Drivers tool.",
         "No driver is installed automatically. Secure Boot signing and hardware compatibility still require validation."])
