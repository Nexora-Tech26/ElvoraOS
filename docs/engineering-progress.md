# Engineering progress

Updated 2026-12-15. Development branch: elvora-next. Previous generation: archive/previous-generation. Never treat a roadmap number as release readiness.

| Part | State | Evidence / remaining work |
|---|---|---|
| 1 | Partial | Roadmap preserved in f72f447c2fbd3e193cf306530b222801eb26a04e; repository layout, identity and versioning acceptance pending. |
| 2–4 | Partial | Architecture and Fedora 45 selection recorded; exact locks and license review pending. |
| 5–6 | Tested, acceptance pending | Actions runs 49605960384 and 49606866818 succeeded; reproducibility and release packaging pending. |
| 7–9 | Partial | Atomic architecture and CI implemented; full image reproducibility and rollback not verified. |
| 10 | Partial | AMD64 boot passed in run 49612899136; later regression, ARM64 and full gate pending. |
| 11–13 | AMD64 VM checks passed | Run 49653633769 confirms kernel, systemd and filesystem markers; ARM64 and physical tests pending. |
| 14–19 | Initial integration, AMD64 VM checks passed | Core packages, locked test account lifecycle, NetworkManager, audio and firmware component checks, persistent journal and development identity. |
| 20 | AMD64 gate passed, full acceptance pending | Core checks required before final boot marker in a185ec53237726d2d10d2348911a5421857f32e6. |
| 21 | ISO hotfix committed; rerun pending | GNOME RPM integration, Anaconda ISO builder and checks. Run 49780032726 failed after QCOW2 succeeded: cannot build manifest, requested repository not found for distribution elvora-45. Corrected os-release ID to fedora and retained ELVORA_PRODUCT_ID=elvora; updated boot identity assertion. New ISO, installer and GNOME boot remain unverified. |
| 22–200 | Not implemented | Development may overlap CI; acceptance remains gated. |

## Active regression
Commit bf1730b535215d55bf65cff680f51ae3a85ddd7d enables command tracing and journal+console diagnostics for boot validation. All existing assertions and final marker remain mandatory. SELinux remains unchanged. Await new QEMU evidence before choosing a functional fix. A separate AVC for chcon is observed but causality is not established.

## Combined core integration
User authorized overlapping builds. Audio playback, Bluetooth, firmware updates, physical hardware, PAM login, full account lifecycle, network connectivity and ARM64 remain unverified. Fedora identity is preserved separately; bootc and package compatibility with the new identity must be tested. No installer ISO is produced by this workflow. Kernel virtual RPM provide failure identified in run 49641897903; fallback committed in f93dbf328da16d0c2816bc2589f0c70d7a0badcc.

## Verified 2026-12-15
Foundation Image #20 (49653633769) succeeded at commit a185ec53237726d2d10d2348911a5421857f32e6. Serial output confirms every core marker and ELVORA_FOUNDATION_BOOT_OK. Artifact 16934027030 is QCOW2, 1454020234 bytes. Foundation CI #33 (49653662326) succeeded at 1927bbbfc3c9b87851c2812570fc59d7e81b9b63. CI #32 was cancelled. Full gates remain open as above.

## Part 21 ISO policy
Every subsequent part must generate a numbered AMD64 ISO in Actions, alongside QCOW2. The current ISO is an experimental Anaconda installer, not a live GNOME image. Kernel smoke testing bypasses the ISO bootloader; firmware boot and installation remain unverified. Part 178 finalizes installer ISO. Update the part number in the build and workflow together. GNOME versions are recorded after resolution, not yet pinned before installation.

## Part 21 regression diagnosis (2026-12-16)
GitHub Actions run 49780032726 failed specifically in the `anaconda-iso` manifest at distro repository lookup `elvora-45`. QCOW2 creation succeeded. Preserve `ID=fedora`/`VERSION_ID=45` for Fedora repository and bootc compatibility, with separately identified Elvora branding `NAME`, `PRETTY_NAME` and `ELVORA_PRODUCT_ID`. This is a compatibility workaround, not a fully independent distribution identity. Do not claim ISO passed until a new full Actions run and checksum/boot smoke test succeed. The image builder still uses a moving `latest` tag; digest pinning is outstanding.

## Part 21 ISO failure #25 (2026-12-16)
Actions run 49783682941: distro lookup fixed; `anaconda-iso` proceeds to Fedora RPM resolution and downloading, then `org.osbuild.rpm` fails reading content-addressed file `sha256:ca45de832f349418a2010ba67cf7ff0560d7cb3f2707cd3ec23bad338fd8965a`. Exact RPM filename/root cause not identifiable in available log; no evidence of a GPG failure. An isolated external osbuild store and full ISO-stage log capture added in commit 44c78ccc6f1897a56e96a5e5c10376a7a0f0ba86. This is diagnostic isolation, not a proven fix. ISO gate still red pending a successful Actions build and boot test. Do not equate QCOW2 success with ISO success.
