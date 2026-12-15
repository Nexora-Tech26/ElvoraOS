# Elvora OS

**Designed as one.**

Development generation: Foundation — pre-alpha. This branch is not a release.

Elvora OS is a planned desktop operating system based on Fedora Atomic (Fedora 45 development base), bootc/OSTree, GNOME, Mutter and Wayland. AMD64 and ARM64 are target architectures; only the AMD64 foundation VM has passed the integrated boot check so far.

## Product direction

- Material Inset UI: dark default, Electric Blue, squircle geometry and integrated window frames.
- Island Shell: five bottom islands and an attached Pulse notch.
- Original GNOME applications, GTK4/libadwaita, Flatpak and RPM.
- Atomic updates, SELinux, upstream hardware support and Anaconda installation.
- English-first interface with later localization.

These are roadmap targets, not claims of implemented functionality. The previous generation is preserved on `archive/previous-generation`. Development takes place on `elvora-next`.

## Engineering

- [Verified progress and open gates](docs/engineering-progress.md)
- [Architecture](architecture/next-generation.md)
- [Licensing policy](docs/licensing-policy.md)
- [Foundation image and limitations](docs/foundation-gate.md)
- [GitHub Actions](https://github.com/Nexora-Tech26/ElvoraOS/actions)

Current foundation artifacts are QCOW2 VM disks, not installer ISOs. No production release is authorized. Upstream licenses apply; proprietary independent components must not be published without authorization.
