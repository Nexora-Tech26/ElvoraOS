# Fedora base selection — Part 3

Select Fedora 45 Silverblue as upstream reference, released 2026-11-03. https://fedoramagazine.org/whats-new-for-fedora-atomic-desktops-in-fedora-linux-45/

Target x86_64 and aarch64 independently. Use stable Fedora and updates repositories only. Pin release now; resolve exact RPM NEVRAs, repository snapshots and image digests before production builds. Never claim reproducibility until locks are generated and validated. Preserve security updates through reviewed lock refreshes. Deployment backend selection remains Part 7. Run `bash build/validate-fedora-base.sh` for configuration checks and `bash build/validate-fedora-base.sh --online` on a Fedora DNF5 builder with configured official repositories to verify package availability for both architectures. ARM64 installer and hardware support are not yet verified. Part 1 and Part 2 gates remain open. No ISO is produced by this step.
