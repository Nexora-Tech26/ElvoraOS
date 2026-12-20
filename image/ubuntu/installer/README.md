# Elvora Installer — Part 77
Native GTK4/libadwaita preview, English UI, follows system color scheme and
Hatter named icons. Launched from the application grid or pinned live taskbar.
The four pages are Welcome, Region, System, and Review. Region collects an
English locale, IANA timezone and XKB keyboard layout/variant. Choices stay in
memory and do not alter the live session. The hardware page obtains architecture,
RAM, UEFI, Secure Boot and TPM 2.0 through read-only checks, and lists physical
disks via explicit lsblk JSON columns. It does not expose UUIDs, serial numbers
or mount paths. Unknown firmware/security state is displayed as unknown.
Disk inventory failure is reported rather than silently treated as an empty
installation target. Mounted, removable and read-only flags are informational:
no disk is classified as safe to erase.

Review can copy a validated, versioned preview-only JSON draft. It contains no
target disk, no credentials and no executable command. The only completion action
is Done. There is no install action, partitioning, format, encryption enrollment,
privilege escalation, account creation or system mutation. These are separate
future steps; any future executor must reject this draft as authorization,
revalidate hardware and independently confirm destructive operations.

Unit tests exercise settings validation, storage parsing, timeout handling,
and packaging. The Xvfb build gate constructs the GTK pages and exercises
navigation with a synthetic disk, never with the CI runner's disks.
