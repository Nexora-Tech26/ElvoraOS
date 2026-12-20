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
