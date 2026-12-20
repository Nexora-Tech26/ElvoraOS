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
