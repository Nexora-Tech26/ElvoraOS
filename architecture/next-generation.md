# Elvora OS next-generation architecture

Status: proposed; Part 1 initialization and CI gates remain pending. Legacy files are not authoritative for this generation.

## Boundaries
- Base: pinned Fedora Atomic image, RPM build inputs, transactional deployment and rollback. Select bootc or OSTree in the image architecture gate; do not mix deployment mechanisms.
- Session: GDM launches GNOME Shell with Mutter on Wayland; XWayland provides legacy clients. Maintain versioned upstream patches.
- Shell: GJS modules for five bottom islands (Start, Taskbar, Downloads/Photos, Time, Control Center) and top Pulse. Use native Shell actors and window tracking; reserve work area; preserve fullscreen and accessibility.
- Toolkit: GTK4/GSK component library with central tokens, Inset Frame, 22px outer radius, dark palette and Electric Blue. Patch GNOME apps where widget structure requires it. Qt/Electron adapters are best effort.
- Services: NetworkManager, BlueZ, PipeWire/WirePlumber, UPower, power-profiles-daemon or compatible provider, systemd, fwupd, SELinux enforcing, Polkit and XDG portals. Use existing authenticated APIs rather than privileged shell commands.
- Apps: upstream GNOME apps, GNOME Software, Flatpak and RPM image components. Anaconda WebUI for installation.
- Optional subsystems: Waydroid, Wine/Proton, Connect and AI; isolated from critical boot/session paths.

## Data flows
Shell -> service D-Bus APIs -> hardware/system state -> signals -> Shell UI. Actions require service authorization; failures surface in UI. Launcher -> desktop entries -> application activation -> Mutter window tracking -> taskbar. Tabs -> XDG directories -> local metadata/thumbnails -> file actions. Pulse -> GNOME notification pipeline/MPRIS/approved activity providers -> grouped display. Updates -> signed image registry -> deployment service -> next boot -> health checks/rollback. Connect -> authenticated encrypted peer channel; AI -> consent boundary -> local runtime or configured cloud provider.

## Trust and persistence
System image is managed transactionally; user data persists independently. Secrets use system key storage; no credentials in repository. Privileged operations use narrow Polkit policies. Keep proprietary independent code out of public repository until distribution policy is resolved; comply with upstream licenses.

## Build and verification
Separate AMD64 and ARM64 artifacts. Pin base and dependencies, generate SBOM, sign release artifacts. CI must validate package builds, boot, session runtime, service integration, installer and rollback. Physical hardware support remains unverified until tested. No Part is accepted solely on documentation or compilation.

## Open decisions
Fedora version, deployment backend, exact GNOME ABI, image pipeline and hardware matrix remain for subsequent Parts. Part 1 must be completed before accepting Part 2.
