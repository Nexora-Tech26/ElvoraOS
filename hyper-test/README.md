# Elvora Hyper — experimental live ISO

Independent prototype: official CachyOS Live ISO profile and kernel, Hyprland,
original Caelestia Shell/CLI and pinned upstream dotfiles. x86-64 only.
Not an ElvoraOS Part and not a replacement for elvora-next.

Boot directly into the live user on tty1; Hyprland starts the Caelestia shell.
Super opens the launcher, Super+T opens Foot, Super+W opens Firefox,
Super+E opens Thunar. This is intentionally a live-only test (no installer).
Test in a VM with working 3D acceleration before physical hardware.
Ctrl+Alt+F2 provides a TTY if the graphical session fails.

The workflow builds one ISO and uploads it, its package list, boot report
and SHA256 checksums. The source revisions are pinned but rolling package
versions and AUR builds are not; this is not a reproducible release.
Third-party source projects retain their original licenses. See build.sh.
