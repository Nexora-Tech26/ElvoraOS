"""Non-destructive LUKS2 policy and crypttab planner for the future installer."""
import argparse
import json
import re
import runpy
import shutil
import uuid
from pathlib import Path


def build_plan(volume_uuid, mapper="elvora-root", *, tpm=False,
               secure_boot=False, tpm2_detected=False):
    """Return policy metadata only; never format, enroll, or write a disk."""
    value = str(uuid.UUID(volume_uuid))
    if not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}", mapper):
        raise ValueError("Invalid mapper name")
    if tpm and not (secure_boot and tpm2_detected):
        raise ValueError("TPM enrollment requires confirmed Secure Boot and TPM 2.0")
    options = "luks" + (",tpm2-device=auto" if tpm else "")
    return {
        "format": "LUKS2",
        "mapper": mapper,
        "luks_uuid": value,
        "crypttab": f"{mapper} UUID={value} none {options}",
        "passphrase_required_at_provisioning": True,
        "recovery_key_required": True,
        "recovery_key_confirmation_required": True,
        "tpm": {"enabled": tpm, "pcrs": [7, 11] if tpm else [],
                "reenrollment_needed_after_policy_change": tpm,
                "initrd_phase_policy_required": tpm},
        "initramfs_integration_required": True,
        "execution_performed": False,
    }


def status(boot):
    tools = {name: shutil.which(name) is not None
             for name in ("cryptsetup", "systemd-cryptenroll", "systemd-cryptsetup")}
    return {"tools": tools, "secure_boot": boot["secure_boot"],
            "tpm2_detected": boot["tpm2_detected"],
            "tpm_policy_available": all(tools.values()) and
            boot["secure_boot"] is True and boot["tpm2_detected"],
            "automatic_root_unlock_configured": False,
            "execution_performed": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="action", required=True)
    sub.add_parser("status", help="read-only capability status")
    plan = sub.add_parser("plan", help="preview a future crypttab entry")
    plan.add_argument("--uuid", required=True)
    plan.add_argument("--mapper", default="elvora-root")
    plan.add_argument("--tpm2", action="store_true")
    args = parser.parse_args()
    boot = runpy.run_path("/usr/local/bin/elvora-boot-status")["inventory"]()
    try:
        if args.action == "status":
            result = status(boot)
        else:
            result = build_plan(args.uuid, args.mapper, tpm=args.tpm2,
                                secure_boot=boot["secure_boot"] is True,
                                tpm2_detected=boot["tpm2_detected"])
    except ValueError as exc:
        parser.error(str(exc))
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
