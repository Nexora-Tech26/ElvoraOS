# Part 76 — two native build profiles; one ISO per run
The push workflow automatically builds AMD64 only. The same workflow can be
manually dispatched with architecture=arm64 on a native ARM runner. No matrix,
no second ISO and no cross-architecture chroot. Local builder:
`ELVORA_ARCH=arm64 bash build/ubuntu-live.sh` (native AArch64 host).
An AMD64 host must use amd64; unsupported architectures and nonempty previous
ISO output are rejected. Both images use Ubuntu Resolute repositories, with
ubuntu-ports on ARM64. AMD64 retains legacy BIOS + UEFI boot and Secure Boot/TPM
emulation. ARM64 uses BOOTAA64.EFI, an AArch64 UKI and GPT + UEFI only. The ARM
smoke test uses AAVMF, virtio and the PL011 serial console, with no host EFI
changes. It checks UEFI live-root boot, not ARM Secure Boot or TPM enrollment.
ARM64 is experimental until that workflow and representative real PC hardware
are verified. ARM support does not mean Apple Silicon, every Snapdragon laptop,
or all SBCs boot; board-specific firmware and drivers can still be required.
Development certificates remain ephemeral and require separate trust enrollment.

# Desktop layout
OpenBar remains installed with the Trilands profile. Kiwi, the active app name,
the native workspace control and clipboard are on the left; Orbit's actual menu
actions occupy the center; clock, notifications and quick settings stay on the
right. Orbit fallback and real menu support depend on app compatibility. The
existing separate bottom launcher, taskbar and folder wrappers remain centered,
with increased spacing and rounded capsules, plus the Elvora glyph through the
icon theme. Elvi is planned, not a nonfunctional placeholder. Hatter is the default
icon theme; apps and standard symbolic controls resolve icon names through it
and its fallbacks. Actual live shell geometry, theme and multi-monitor allocation
still require runtime visual testing.
