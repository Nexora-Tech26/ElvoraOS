# ElvoraOS — current agreed roadmap (Part 1–264)

55 new UI parts inserted after Part 87 by user direction. Parts 1–87 remain
unchanged; original parts 88–209 shift by +55. The repository has an explicitly
documented original 1–150 outline and historical detailed master roadmap to
205; the exact scope of original Parts 206–209 is unverified. The 264 numbering
is the user's requested total, not a claim that every historical scope is confirmed.

## Current assumptions

Ubuntu 26.04 LTS; GNOME 50; Mutter/Wayland; AMD64 and ARM64; original
Elvora Material Expressive (replacing the prior Meowterial You direction);
Hatter; GTK4/libadwaita; systemd-boot; LUKS2 and TPM 2.0; Firefox; English
initial UI; GNOME apps, LibreOffice (optional install from Part 84), Elvora tools;
continuous interactive frame with inward rounded panel joins instead of islands;
Elvi; ISO target 1–2 GB. Part 87 built 1.53 GB AMD64, passed Live boot and size
gate, but installed login verification failed. Part 88 subsequently passed
plain and LUKS2 installation/login, Live boot, and the size gate at 1.53 GB.
Maintain the 500 MB saving gate.
Preserve existing functionality during migration.

## Confirmed scopes

| Part | Scope |
|---|---|
| 71 | systemd-boot and UEFI |
| 72 | Plymouth and boot screen |
| 73 | Secure Boot and component signing |
| 74 | LUKS2 and TPM 2.0 foundation |
| 75 | Hardware, drivers and diagnostics |
| 76 | AMD64, ARM64 and island layout integration |
| 77 | GTK4/libadwaita installer, region and hardware |
| 78 | Disk and GPT partition manager, Firefox |
| 79 | Installation engine, EFI, systemd-boot and Meowterial You polish |
| 80 | VM disk encryption, recovery key and LUKS2 header backup |
| 81 | User and system configuration, account, password, hostname, permissions and region |
| 82 | OOBE, privacy and personalization |
| 83 | Comprehensive installer, boot and user configuration tests |
| 84 | Modified GDM login screen — implemented in Part 87 source; runtime verification pending |
| 85 | Login screen widgets — implemented in Part 87 source; runtime verification pending |
| 86 | Plymouth, animation and boot polish |
| 87 | Automatic hardware detection and verified driver selection; integrate 84–86 |
| 88 | Elvora Material Expressive Foundation |
| 89 | Dynamic Semantic Color Engine — wallpaper palettes and scoped calendar accent |
| 90 | Elvora Motion runtime — cancellable spring and color transitions |
| 91 | Expressive Shape Library — organic contours, state morphs and Cairo surface |
| 92 | Shared Shell and GTK design adapters, interactive component gallery |
| 93 | Frame renderer: continuous inward-rounded visual perimeter, dynamic palette |
| 94 | Attached panel contours: four-edge concave joins, reversible animation and temporary live preview |
| 95 | Native Mutter work-area reservations, rounded-corner safe maximization bounds and transactional fallback |
| 96 | Independent monitor frames and struts, logical scaling, orientation and hotplug reconciliation |
| 97 | Frame rendering stability, idle-safe paint failure recovery, hidden-surface optimization and Cairo visual gate |
| 98 | Vertical frame taskbar reusing native favorites, running apps, grouped windows and actions; legacy fallback |
| 99 | Primary-monitor workspace rail, native workspace activation, animated indicator and reserved lane |
| 100 | Bottom-left frame clock and attached calendar with GNOME calendar-server events; native clock fallback |
| 101 | Hover and grouped-window previews, keyboard focus navigation, favorite reordering and drag isolation |
| 102 | Lower-left Control Center, animated bottom-right attachment, native Wi-Fi/Bluetooth and theme controls |
| 103–141 | Material Expressive implementation and regression testing (see detailed UI roadmap) |
| 142 | Final redesign checks, recovery, VM login and ISO size report |
| 143 | Dynamic wallpapers, light and dark themes (original 88; consolidate with Part 89) |
| 144 | System sounds and animation polish (original 89) |
| 145 | Stabilization, optimization and regression testing (original 90) |

## Revised stages

| New parts | Original parts | Scope |
|---|---|---|
| 01–87 | 01–87 | Completed/previous foundation, Linux, GNOME, architecture, UI, Shell, desktop, boot and installer work |
| 88–142 | New | [55-part UI redesign](elvora-material-expressive-roadmap.md) |
| 143–145 | 88–90 | Wallpapers, sounds, stabilization |
| 146–155 | 91–100 | Elvora Manager, Boot Creator, Backup |
| 156–165 | 101–110 | Productivity, Elvi |
| 166–175 | 111–120 | Elvi, Live Activities, Connect |
| 176–185 | 121–130 | App Bridge |
| 186–195 | 131–140 | Store and developer tools |
| 196–205 | 141–150 | System polish |
| 206–210 | 151–155 | Windows compatibility (historical scope) |
| 211–220 | 156–165 | Connect and AI (historical scope) |
| 221–230 | 166–175 | Updates/security (historical scope) |
| 231–240 | 176–185 | Installer/images (historical scope) |
| 241–250 | 186–195 | Beta/globalization (historical scope) |
| 251–260 | 196–205 | ElvoraOS 1.0 (historical scope; release subject to quality gates) |
| 261–264 | 206–209 | Reserved; exact original scopes require confirmation |

Preserve the historical [master engineering roadmap](master-engineering-roadmap.md)
as reference; its Fedora, obsolete visual assumptions and numbering do not override
this current roadmap. Do not invent missing per-part scopes.

Next after Part 115: **Part 116 — Lock screen layout, animations and privacy-preserving widgets.**

User clarification: replace the old Elvora topbar and dock and the native GNOME
app-grid launcher in the final frame session. Keep them available during the
migration until the frame’s own equivalent controls, Start, taskbar, overview
navigation and fallback pass their gates. No duplicate legacy shell in the
finished desktop. Part 106 replaces the single Super-key launcher action with
Elvora Start (toggle open/closed); preserve other Super shortcuts and native
fallback when the frame session is unavailable.
