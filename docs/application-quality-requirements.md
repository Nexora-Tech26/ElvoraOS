# Application strategy (supersedes earlier custom replacement requirements)
Ubuntu 26.04 LTS, GNOME 50. Retain upstream GNOME applications; discontinue prototype replacements. Five native Rust GTK4/libadwaita applications, dark default, Fluent icons until Parts 51–53, no visible Elvora prefix, minimize and close controls. GNOME/macOS-inspired adaptive layouts; future Material 3 Expressive and Material Inset.
## Schedule
- Part 27: Mutter Integration + Code Editor (GtkSourceView 5, VTE GTK4, LSP, DAP, Git; projects, tabs, search, diagnostics, extensions).
- Part 28: XWayland Compatibility + VM (QEMU/KVM, libvirt, SPICE; creation, storage, networking, snapshots, console, import/export).
- Part 29: GNOME Session + Internet (WebKitGTK 6; tabs, profiles, bookmarks, history, downloads, private mode, security).
- Part 30: Display Manager + Connect (authenticated pairing, KDE Connect integration, files, clipboard, notifications, supported phone capabilities).
- Part 31: Shell Source Architecture + AI (local/cloud models, consent, history, files, editor integration, privacy).
Retain original roadmap numbering through Part 205. Each part must integrate actual backend functionality, test and document limitations, and produce an AMD64 ISO with checksum and boot validation in Actions. Subsequent application and ecosystem stages continue refinement; do not claim parity with reference products without testing. No fake functionality or theme-only claims of native GTK4 porting. Optional heavyweight dependencies and models should not inflate base ISO unnecessarily.

## Detailed product requirements
Code Editor: native GTK4/libadwaita project sidebar, tabbed split editor, integrated terminal and diagnostics panel, Python virtual environments, multi-language syntax/LSP/DAP integration (Python, Rust, C/C++, C#, Java, Kotlin, JS/TS, HTML/CSS, Go, PHP, Swift, Bash, SQL, JSON, YAML), configurable toolchains, Git and consent-based AI project context, refactoring and code generation. Distinguish syntax support from installed language servers and debuggers.
VM: guided presets for Windows 10/11, Ubuntu, Fedora, Debian, Arch, Mint, openSUSE and custom ISO; configurable CPU/RAM/storage, firmware, TPM, Secure Boot, network, USB, GPU, architecture, snapshots, shared folders and console. Detect host capabilities and distinguish hardware acceleration from emulation; no bundled proprietary OS images.
Internet: horizontal tabs at top, web content filling center, bottom toolbar with back/forward/reload, combined address/search, bookmarks, downloads and menu. Native WebKitGTK 6 frontend; profiles, tab groups, history, private mode, tracker blocking, passwords, session recovery and developer tools. Validate resize and keyboard accessibility.
All five apps require actual backend integration and polished responsive GTK4/libadwaita layouts, not mockups or shortcut launchers. These requirements are specifications, not claims of implemented functionality.
