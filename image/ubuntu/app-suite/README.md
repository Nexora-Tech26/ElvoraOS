# Part 75 — GNOME application integration and hardware
The existing GNOME apps, Meowterial You and Hatter remain the default. Utilities uses
native GTK4/libadwaita widgets, system colors, and three compact views. It adds
read-only runtime hardware detection, Ubuntu driver discovery, local batch SHA-256,
expected checksum verification, and bounded UTF-8 text differences. No data uploads.
The Nautilus script is copied into newly created users' home directories from
/etc/skel; select files and use Scripts > Verify SHA-256 or select two text files for Scripts > Compare text files. Existing users can copy
the script manually. Text Editor enables line numbers and current-line highlighting
only if the installed schema supports those boolean preferences.

Mesa Vulkan, distribution firmware (already present), Bluetooth, ALSA and PipeWire
are installed in the image. NVIDIA driver discovery uses ubuntu-drivers; the actual
installation is deliberately deferred to an installed system with administrator
approval and valid package metadata, including Secure Boot signing when required.
No arbitrary third-party driver downloads, blacklist changes, or host driver changes.
If graphics initialization fails, use a known-good boot medium or recovery environment; no automatic fallback switch is implemented here. Hardware reporting is not a
guarantee that a physical device works; test on real hardware. ARM64 is not built yet.

The GNOME apps are not forked in this part. Advanced calculator graphs, calendar
tasks, GPU monitoring, stores for other platforms, etc. remain separate future
work. Native settings, workflows and tools are preferred to a redundant shell.
