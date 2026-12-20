# Part 71 — boot foundation

- AMD64 live media uses systemd-boot with a hidden default menu on UEFI.
  Hold Space during startup for the safe graphics entry.
- Legacy BIOS uses an embedded GRUB fallback; no GRUB EFI binary is included.
- ISO contains one appended FAT32 ESP with bootloader, kernel, initramfs and
  loader entries. The image is intended for optical and raw USB boot.
- `elvora-boot-status` reports firmware, Secure Boot state and detected TPM
  generation without modifying firmware variables, TPM state or disks.
- ARM64 staging names and PE machine validation are prepared, not an ARM64
  bootable distribution. No enrollment, disk encryption, signed boot chain
  or installed-system bootloader setup is implemented yet.
- Secure Boot support is **not** claimed: this development boot chain has
  no Elvora signing/enrollment policy. Test with non-Secure-Boot firmware.
- Part 72 will add Plymouth; Part 73 will design signed boot and enrollment;
  Part 74 will integrate LUKS2 with recovery keys.

## Part 72 — Elvora boot experience

Normal boot enables quiet splash and prefers the graphical console. The
Elvora Plymouth two-step theme uses the distribution's prompt-safe animation
assets, a deep navy background, and the same E mark as the shell menu.
The install script regenerates the initramfs and verifies the selected theme,
logo, renderer and boot checkpoint are included. Escape allows access to
Plymouth's boot messages. Safe graphics entries disable Plymouth and omit
quiet/splash. The serial checkpoint is emitted after mounting the live root;
it does not assert that a desktop or graphical splash was rendered.
No LUKS enrollment, GDM replacement or secure boot policy is added here.

## Part 73 — development Secure Boot

UEFI media now contains a signed systemd-boot manager and two independently
signed UKIs (normal, safe graphics). Each UKI includes kernel, initramfs,
OS metadata and fixed boot arguments. The build compares embedded kernel
and initrd content with the inputs and verifies Authenticode signatures.
It also corrupts a temporary signature-test copy and requires rejection.

The signing certificate is generated uniquely for each build. Only public
PEM/DER certificates and a SHA-256 fingerprint are published. Private
material stays in a restricted temporary signing directory and is removed
after signing. The build does not use or enroll production keys.

A fourth VM smoke test uses a disposable OVMF variable store with the
development certificate and Secure Boot enforcement enabled. The guest
must report Secure Boot enabled and reach the live-root checkpoint.
This does not enroll keys on physical devices or establish trust from
Microsoft/OEM firmware; do not replace a real machine's PK or KEK.
Legacy BIOS remains outside Secure Boot. The live squashfs itself is
not authenticated by the UKI; verified-root design and release signing
are separate future work. Never treat a per-build development certificate
as a persistent release trust anchor.
