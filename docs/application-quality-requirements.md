# Application strategy (supersedes earlier custom replacement requirements)
Ubuntu 26.04 LTS, GNOME 50. Retain upstream GNOME applications; discontinue prototype replacements. Five native Rust GTK4/libadwaita applications, dark default, Fluent icons until Parts 51–53, no visible Elvora prefix, minimize and close controls. GNOME/macOS-inspired adaptive layouts; future Material 3 Expressive and Material Inset.
## Schedule
- Part 27: Mutter Integration + Code Editor (GtkSourceView 5, VTE GTK4, LSP, DAP, Git; projects, tabs, search, diagnostics, extensions).
- Part 28: XWayland Compatibility + VM (QEMU/KVM, libvirt, SPICE; creation, storage, networking, snapshots, console, import/export).
- Part 29: GNOME Session + Internet (WebKitGTK 6; tabs, profiles, bookmarks, history, downloads, private mode, security).
- Part 30: Display Manager + Connect (authenticated pairing, KDE Connect integration, files, clipboard, notifications, supported phone capabilities).
- Part 31: Shell Source Architecture + AI (local/cloud models, consent, history, files, editor integration, privacy).
Retain original roadmap numbering through Part 205. Each part must integrate actual backend functionality, test and document limitations, and produce an AMD64 ISO with checksum and boot validation in Actions. Subsequent application and ecosystem stages continue refinement; do not claim parity with reference products without testing. No fake functionality or theme-only claims of native GTK4 porting. Optional heavyweight dependencies and models should not inflate base ISO unnecessarily.
