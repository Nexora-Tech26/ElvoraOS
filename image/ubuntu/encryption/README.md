# Part 74 — Encryption foundation

The live image contains cryptsetup/LUKS2, cryptsetup-initramfs, systemd-cryptsetup
and TPM2 tools. `elvora-encryption status` is read-only. `elvora-encryption plan`
produces a proposed UUID-based crypttab entry; it does not write crypttab,
format disks, enroll keys, or change firmware.

The planned installer must require explicit selection of a target, a
passphrase, a separately stored and confirmed recovery key, and an
authenticated header backup. It must not remove the passphrase keyslot
when enrolling TPM. Auto-unlock is opt-in and only proposed when Secure
Boot and TPM2 are detected. PCR 7/11 binding must account for the installed
UKI measurement and boot phase: enrollment from live userspace is NOT
a valid substitute for an installed-system initrd unlock policy. Updates
and firmware changes can require recovery or signed PCR-policy renewal.
No PIN-free TPM fallback is allowed when Secure Boot is unavailable.

Development CI boots the same signed ISO with a disposable swtpm and
a gated VM-only test. It creates a new sparse file in /run, checks the
associated loop backing file, encrypts it with LUKS2, rejects a bad key,
checks password and recovery key, registers a TPM2 token, unlocks without
a keyfile, and checks encrypted data round-trips. The test removes its
mapper, loop and temp files. Keys and private logs are not exported.
The test-only PBKDF parameters never define production settings.

The installed system, encrypted root provisioning, recovery-key UI,
Plymouth password prompt on an actual encrypted root and TPM unlock
across a reboot will be validated with the installer. No current live
image or user disk is automatically encrypted by this part.

## Part 80 status
The VM-only image engine provisions an encrypted ext4 root, two separately tested
keyslots and an offline LUKS header backup. The encrypted VM boot gate uses the
recovery key; it does not enroll the installed root in a TPM. Existing live-ISO
TPM testing remains independent of installed-system auto-unlock.
