# Elvora Installer — Part 78

Native GTK4/libadwaita English preview with Welcome, Region, System, Storage and Review pages.
Storage inventory is read-only. Existing partitions, filesystem signatures and EFI type are
shown; Windows/Linux hints are not reliable OS detection. Targets start unselected.
Mounted, read-only, dependent, removable and USB disks and non-UEFI sessions are blocked.
A separate acknowledgement is required before generating a replacement preview.
Automatic GPT planning uses a 1 GiB EFI FAT32 partition and ext4 root; manual mode
changes root size and leaves unused space. Alignment reserve is included in size accounting.
No alongside-install, shrink, formatting, encryption, privileged action or disk writes.
A refresh resets selection and acknowledgement. Drafts remain non-executable and cannot
authorize future writes; an executor must freshly validate devices and ask separately.
The build gate tests the GUI with synthetic storage, not host disks. The next stage is
the installation engine; physical hardware and installation are not yet validated.

Firefox is installed from Mozilla's signed APT repository as an unmodified DEB.
The repository key fingerprint is checked and the Ubuntu Snap transition package is
excluded. Firefox is pinned to the taskbar and registered for HTTP, HTTPS and HTML.

## Part 79

The separate root-only image engine creates a new 20 GiB sparse VM disk from a
trusted SquashFS payload in a private mount namespace. It partitions only its
new file-backed loop device, extracts the system, writes UUID-based fstab,
and installs an unsigned UEFI fallback systemd-boot entry with matching kernel
and initramfs. No existing image, physical drive or firmware variable is written.
The AMD64 ISO workflow installs the actual payload in a temporary VM disk and
requires an installed ext4 root and mounted FAT EFI partition boot marker.
The graphical installer remains preview-only until physical target authorization,
encryption and account setup are integrated. Secure Boot for the installed disk
and ARM64 installation boot have not been verified.

## Desktop polish
MeowterialYou remains the palette owner, OpenBar owns the top panel and Elvora owns bottom islands. Part 79 adds sampled tonal outlines, stronger default blur, more expressive Shell geometry, spring-like icon motion and menu-content transitions. Existing animation and high-contrast preferences are respected. Real GNOME frame pacing and multi-monitor rendering still require runtime validation.
