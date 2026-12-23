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

## Part 80 — encrypted installation on disposable VM disks

Storage preview offers LUKS2 and a separate recovery acknowledgement, but never
collects or exports actual secrets. The experimental image engine accepts
`--create-encrypted-image TRUSTED_SQUASHFS NEW.img PRIVATE_PASSPHRASE_FILE NEW_RECOVERY_FILE`.
The private passphrase file must be mode 0600, contain 16–512 bytes of passphrase
text without a trailing newline, and be kept outside the image. A separate
64-character random recovery key and LUKS header backup are written to new
mode-0600 files. Both keys are tested; the recovery file and header must be
stored securely off the encrypted disk. The root is ext4 inside LUKS2, the ESP
remains unencrypted. The engine writes crypttab and rebuilds initramfs.
The AMD64 gate creates a fresh encrypted disk, boots through a disposable
UEFI VM and supplies the recovery key at the serial unlock prompt. No keys or
images from this test are published. The existing signed live ISO TPM smoke
is preserved. TPM root auto-unlock remains disabled pending signed installed
UKI and phase-aware PCR policy; the GTK installer cannot format real disks.

## Part 81 — local administrator and computer identity

The GTK preview validates full name, Linux username, hostname and matching
passwords. The copied setup draft contains identity metadata only; no password
or hash. The VM engine optionally accepts `--account-spec PRIVATE.json` after
either image-creation command. The private mode-0600 JSON contains exactly
full_name, username, hostname and password. Provisioning is limited to the
newly mounted VM root in a private mount namespace: create one administrator,
set the password through chpasswd stdin, create a private home folder, set
hostname and hosts. Existing accounts, groups and home directories are rejected.
No automatic login is enabled. Both ordinary and encrypted VM smoke paths
require an installed-account boot marker. The GDM/PAM interactive login flow
and physical-disk authorization remain future acceptance gates.

## Part 83 — progress and error recovery

The native GTK installer adds a clearly marked, animated **simulation** after
Review, including a failed-copy preview. Password fields are cleared when
entering the simulation. The experimental VM image engine now emits allowlisted
phase and terminal events; successful publication is reported only after
cleanup. A nonzero exit reports the failed stage (including preflight), without
adding raw command output or credentials to the graphical summary.

To monitor a separately authorized VM image installation, capture its stdout
in a regular file (for example via tee), then use
`elvora-installer --monitor-progress /path/to/engine.log`. This opens a read-only
monitor; closing it never cancels or starts the engine. A fresh log is required
for each invocation. Stage progress is approximate, not measured bytes/time.
The monitor ignores arbitrary text; it cannot initiate or retry disk writes.
The AMD64 smoke tests verify the phases on plain and LUKS2 VM images.
Physical installation and actual execution from the graphical preview remain
disabled.

The OpenBar build gate now expects the shipped 28 px radius, consistent with
Part 79, and source preflight checks expectations against the schema/override.

## Part 84 — completion and first boot

Successful VM image creation writes a sanitized installation receipt
(`/etc/elvora-installation.json`): version, part, storage mode, account flag
and first-boot target. No credentials, recovery material or identifying
account details are included. The installed boot gate checks the receipt and
the first-run account together. The monitor gives safe instructions to boot
the new guest rather than rebooting the host. Welcome identifies standard
or encrypted installation and provides optional app installation guidance.
The GTK installer stays non-destructive; actual physical-disk install is
not enabled.

## Part 85 — installed account acceptance gate

Both disposable AMD64 VM paths now require an actual serial-console
authentication with the randomly generated administrator password, rather
than accepting root/identity markers alone. The authenticated shell must
verify its username, UID, writable home, sudo group membership and first-run
eligibility. For LUKS2, the generated recovery key is sent only to the unlock
prompt before login. The test publishes only fixed status markers, never raw
serial output or credentials (even on failure). The test VM uses a fresh
image with snapshot writes, and the 500 MB ISO saving gate is retained.
This does not validate GDM graphical login or physical disk installation.

## Part 87 — integrated Parts 84–86

A GDM-only greeter extension and separate dconf profile implement the pending
login branding and read-only widgets. The final compressed initramfs is also
checked for all 32 original Plymouth motion frames. The disposable VM login
gate verifies the installed GDM configuration and safe boot entry; it does
not substitute for a graphical greeter test.

Installed-account autostart performs read-only hardware inventory and driver
selection from Ubuntu's local trusted package cache. Results are private
per-user state, no automatic package installation or arbitrary download.
A cleaned ISO needs an explicit signed package index refresh before online
driver recommendations are available.

## Part 115 installer follow-up — regional setup and live VM installation

The region page provides 61 locale variants, 34 keyboard layouts, an offline
schematic world map with IANA city coordinates, country and time-zone search,
and local time. Choosing a map marker selects its time zone and suggests a
locale for the country where supported; the user may override either.
The wizard chrome remains English. Installed application translations depend
on the translation data supplied by the application's packages. Locale files
are generated on the installed root, not in the live session.

The existing image creation engine also accepts an optional final
`--regional-spec FILE.json` argument (locale, timezone, keyboard). It generates
the selected locale and configures timezone, keyboard and GNOME input sources.
The ordinary AMD64 installed-image smoke test exercises this real regional
configuration before guest authentication.

The new graphical execution path is intentionally experimental: only a
UEFI QEMU/KVM live ISO session with Secure Boot disabled, a blank whole
virtio disk, automatic GPT and no encryption. It requires explicitly typing
the disk path at Review; a root helper repeats target and live-media checks,
rejects existing signatures, checks logical sector size, size and mount
status, and runs the installer in a private mount namespace. Account data is
sent on stdin, kept in a root-only temporary directory and removed afterward.
No new sudo permission is granted; the existing live-session privilege model
must allow sudo. The GUI displays actual engine stages and waits for exit.
Physical disks, manual partitioning, nonempty disks and encrypted installation
from the GUI remain preview-only; the previous encrypted image CLI stays
available. No claim is made of end-to-end testing of the new raw virtio path
or physical installation. Use a disposable VM and a new blank disk.
