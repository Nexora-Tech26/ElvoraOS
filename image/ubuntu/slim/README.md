# Part 84 — Slim image policy

AMD64 Part 83 built successfully at 1,069,916 ISO sectors (2,191,187,968 bytes).
Part 84 targets at least 500,000,000 bytes saved (maximum 1,691,187,968 bytes).
CI verifies the actual ISO file size and publishes a JSON report. No claim
about achieved savings is made until the image is measured.

* LibreOffice moves from the offline payload to optional installation.
  GNOME Software or `sudo elvora-install-office` installs the complete suite.
* AMD64 omits specialized Qualcomm SoC/graphics, Marvell Prestera, Mellanox
  Spectrum, Netronome and QLogic firmware files through a documented dpkg
  exclusion policy. This preserves kernel metapackage dependencies, AMD/Intel/
  NVIDIA graphics, standard PC wireless firmware and ARM64 firmware policy.
  Certain specialized or Qualcomm devices may need an Ethernet connection
  or other working networking to run `sudo elvora-restore-firmware` afterwards.
  The command removes the exclusion policy and reinstalls affected packages
  from Ubuntu. Firmware package selection and omitted bytes are recorded.
* The live initramfs is no longer duplicated inside SquashFS; installed VM
  initramfs is generated in the target root. Live UEFI signed normal/safe
  UKIs, BIOS boot, and the standalone live initramfs remain.
* XZ initramfs, larger SquashFS compression blocks and smaller FAT ESP
  padding reduce overhead. All signed payloads are read back and checked.
* GNOME, Firefox, Hatter, MeowterialYou and user-facing desktop apps remain;
  no language or license files are stripped. This is not a hardware-coverage
  guarantee; real-device validation is still required.
