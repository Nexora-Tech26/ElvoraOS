"""Allowlisted VM installer status protocol. Never exposes raw engine output."""
import os
import stat
from dataclasses import dataclass
from pathlib import Path

PHASES = (
    ("validate", "Checking input", "Check the trusted source image and destination."),
    ("partition", "Preparing image", "Create a new virtual disk and GPT layout."),
    ("luks2", "Protecting data", "Configure LUKS2 and recovery material."),
    ("format", "Creating filesystems", "Prepare the EFI and root filesystems."),
    ("extract", "Copying system", "Extract the ElvoraOS system files."),
    ("encrypted-initramfs", "Preparing encrypted boot", "Rebuild the initial RAM filesystem."),
    ("account", "Creating account", "Configure the first administrator."),
    ("bootloader", "Configuring boot", "Install the UEFI boot files."),
    ("finalize", "Finalizing", "Flush changes and publish the new image."),
)
INDEX = {key: i for i, (key, _, _) in enumerate(PHASES)}
FAILURES = {
    "validate": "Check the trusted source, privileges, private mount namespace and new output path.",
    "partition": "Check available disk space and loop-device support.",
    "luks2": "Check cryptsetup, the private passphrase file and recovery destination.",
    "format": "Check filesystem utilities and available storage.",
    "extract": "Check the source image integrity and available storage.",
    "encrypted-initramfs": "Check cryptsetup-initramfs and the image kernel.",
    "account": "Check the private account specification and account availability.",
    "bootloader": "Check the kernel, initramfs and UEFI boot assets.",
    "finalize": "Check write permissions, output conflicts and temporary resource cleanup.",
}
MAX_LOG = 4 * 1024 * 1024

@dataclass(frozen=True)
class Progress:
    phase: str = "validate"
    state: str = "waiting"
    seen: tuple = ()

    @property
    def fraction(self):
        if self.state == "success":
            return 1.0
        if not self.seen:
            return 0.0
        return INDEX[self.phase] / len(PHASES)

    @property
    def title(self):
        return dict((key, title) for key, title, _ in PHASES)[self.phase]

    @property
    def hint(self):
        return FAILURES[self.phase]

def parse(lines):
    phase, state, seen = "validate", "waiting", []
    for line in lines:
        if state in ("success", "failed"):
            break
        if line.startswith("ELVORA_INSTALL_PHASE="):
            key = line.removeprefix("ELVORA_INSTALL_PHASE=")
            if key in INDEX and (not seen or INDEX[key] > INDEX[seen[-1]]):
                phase, state = key, "running"
                seen.append(key)
        elif line.startswith("ELVORA_INSTALL_FAILED="):
            key = line.removeprefix("ELVORA_INSTALL_FAILED=")
            if key in INDEX and (not seen or INDEX[key] >= INDEX[phase]):
                phase, state = key, "failed"
        elif line == "ELVORA_INSTALL_IMAGE_OK" and phase == "finalize":
            state = "success"
    return Progress(phase, state, tuple(seen))

def read_log(path):
    # Nonblocking and no symlink following; only bounded regular files.
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    with os.fdopen(fd, "rb") as file:
        info = os.fstat(file.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size > MAX_LOG:
            raise ValueError("Expected a regular installer status log (up to 4 MiB).")
        data = file.read(MAX_LOG + 1)
        if len(data) > MAX_LOG:
            raise ValueError("Installer log is too large.")
    # An incomplete final line is not an event yet.
    return parse(data.rsplit(b"\n", 1)[0].decode("utf-8", "replace").splitlines() if b"\n" in data else [])

def demo(encrypted=True, account=True):
    return [f"ELVORA_INSTALL_PHASE={key}" for key, _, _ in PHASES
            if (encrypted or key not in ("luks2", "encrypted-initramfs")) and (account or key != "account")] + ["ELVORA_INSTALL_IMAGE_OK"]

if __name__ == "__main__":
    import sys
    p = read_log(Path(sys.argv[1]))
    required = {"validate", "partition", "format", "extract", "account", "bootloader", "finalize"}
    if "--encrypted" in sys.argv[2:]:
        required |= {"luks2", "encrypted-initramfs"}
    if p.state != "success" or not required.issubset(p.seen):
        raise SystemExit("VM engine did not complete all required phases")
    print("ELVORA_INSTALL_PROGRESS_GATE_OK")
