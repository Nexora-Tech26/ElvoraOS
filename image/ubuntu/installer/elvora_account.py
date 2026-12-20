"""Part 81: validate identity and provision an explicitly requested VM account."""
import argparse
import json
import os
import re
import stat
import subprocess
import unicodedata
from pathlib import Path

RESERVED = {"root", "daemon", "bin", "sys", "sync", "games", "man", "lp", "mail",
            "news", "uucp", "nobody", "sudo", "admin", "systemd", "gdm", "ubuntu",
            "elvora", "www-data", "messagebus", "polkitd"}

def identity(full_name, username, hostname):
    if not isinstance(full_name, str) or not 1 <= len(full_name.strip()) <= 80 or ":" in full_name or any(unicodedata.category(ch).startswith("C") for ch in full_name):
        raise ValueError("Enter a display name without control characters or colons.")
    if not isinstance(username, str) or not re.fullmatch(r"[a-z][a-z0-9_-]{0,30}", username) or username in RESERVED or username.startswith(("systemd-", "gdm-")):
        raise ValueError("Choose a non-reserved lowercase Linux username (1–31 characters).")
    if not isinstance(hostname, str) or not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", hostname) or hostname in {"localhost", "localhost.localdomain"}:
        raise ValueError("Choose a valid lowercase computer name (1–63 characters).")
    return {"full_name": full_name.strip(), "username": username, "hostname": hostname,
            "role": "administrator", "automatic_login": False}

def validate_password(password, confirmation):
    if not isinstance(password, str) or not 12 <= len(password) <= 128 or any(ch in password for ch in "\r\n\x00:") or not password.strip():
        raise ValueError("Use 12–128 characters, without colons or line breaks.")
    if password != confirmation:
        raise ValueError("Passwords do not match.")

def preview(full_name, username, hostname, password, confirmation):
    result = identity(full_name, username, hostname)
    validate_password(password, confirmation)
    # Never export a password, its hash, or the confirmation field.
    return {**result, "password_required": True, "execution_permitted": False}

def read_spec(path):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
    with os.fdopen(fd, "r", encoding="utf-8") as file:
        info = os.fstat(file.fileno())
        if not stat.S_ISREG(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600 or info.st_size > 8192:
            raise ValueError("Account specification must be a private mode-0600 file.")
        spec = json.load(file)
    if not isinstance(spec, dict) or set(spec) != {"full_name", "username", "hostname", "password"}:
        raise ValueError("Invalid account specification.")
    result = identity(spec["full_name"], spec["username"], spec["hostname"])
    validate_password(spec["password"], spec["password"])
    return result, spec["password"]

def run_target(root, args, data=None):
    # Credentials reach chpasswd only via stdin. Never log child output on error.
    result = subprocess.run(["chroot", str(root), *args], input=data, text=True,
                            stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if result.returncode:
        raise RuntimeError("Account provisioning failed: " + args[0])
    return result.stdout.strip()

def provision(root, spec_path):
    root = Path(root).resolve()
    if os.geteuid() != 0 or root == Path("/") or not os.path.ismount(root):
        raise ValueError("Account provisioning requires a newly mounted VM root.")
    if os.readlink("/proc/self/ns/mnt") == os.readlink("/proc/1/ns/mnt"):
        raise ValueError("Private mount namespace required.")
    if "ID=elvora" not in (root / "usr/lib/os-release").read_text().splitlines():
        raise ValueError("Not an ElvoraOS installed root.")
    account, password = read_spec(spec_path)
    username = account["username"]
    for file in ("passwd", "group"):
        if any(line.split(":", 1)[0] == username for line in (root / "etc" / file).read_text().splitlines()):
            raise ValueError("Account or group already exists.")
    if (root / "home" / username).exists() or (root / "home" / username).is_symlink():
        raise ValueError("Home directory already exists.")
    if not any(line.startswith("sudo:") for line in (root / "etc/group").read_text().splitlines()):
        raise ValueError("Administrator group unavailable.")
    run_target(root, ["useradd", "--create-home", "--user-group", "--shell", "/bin/bash",
                      "--comment", account["full_name"], "--groups", "sudo", "--", username])
    run_target(root, ["chpasswd"], username + ":" + password + "\n")
    uid = int(run_target(root, ["id", "-u", username]))
    if uid < 1000 or "sudo" not in run_target(root, ["id", "-nG", username]).split():
        raise RuntimeError("Created account has unexpected privileges.")
    shadow = next((line.split(":")[1] for line in (root / "etc/shadow").read_text().splitlines()
                   if line.split(":", 1)[0] == username), "")
    if not shadow.startswith("$") or shadow.startswith(("!", "*")):
        raise RuntimeError("Password was not provisioned.")
    (root / "home" / username).chmod(0o700)
    (root / "etc/hostname").write_text(account["hostname"] + "\n")
    (root / "etc/hostname").chmod(0o644)
    hosts = root / "etc/hosts"
    lines = hosts.read_text().splitlines() if hosts.exists() else ["127.0.0.1 localhost"]
    lines = [line for line in lines if not (line.split() and line.split()[0] == "127.0.1.1")]
    hosts.write_text("\n".join(lines + ["127.0.1.1 " + account["hostname"]]) + "\n")
    hosts.chmod(0o644)
    # No automatic login and no copy of the account spec in the target.
    # This file contains non-secret identity for the installed-system boot gate.
    marker = root / "etc/elvora-installed-account"
    marker.write_text(username + "\n")
    marker.chmod(0o644)
    print("ELVORA_INSTALL_ACCOUNT_OK")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True)
    parser.add_argument("--spec", required=True)
    args = parser.parse_args()
    try:
        provision(args.root, args.spec)
    except (ValueError, OSError, RuntimeError, subprocess.SubprocessError):
        raise SystemExit("ACCOUNT_PROVISION_FAILED: invalid data or target provisioning error")

if __name__ == "__main__":
    main()
