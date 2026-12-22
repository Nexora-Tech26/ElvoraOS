# Elvora Material Expressive — Parts 88–142

Approved direction: 55 additional UI parts inserted after Part 87; the original
later parts shift by +55. This is the ordered implementation plan, not a claim
that any future part is already implemented.

| Part | Deliverable |
|---|---|
| 88 | Expressive foundation: design tokens, region ownership, geometry primitives, motion model and migration contract |
| 89 | Dynamic semantic color engine: wallpaper seed, tonal palettes, contrast and light/dark mode |
| 90 | Elvora Motion runtime: spring/morph transitions, cancellation, reduced motion and frame pacing |
| 91 | Shape library: asymmetric corners, capsules, scallops, expressive buttons and state interpolation |
| 92 | Shared Shell and GTK design adapters, component previews and accessibility foundation |
| 93 | Frame renderer: continuous screen border with inward rounded corners |
| 94 | Attached-panel contours: seamless concave joins and animated expansion |
| 95 | Work-area reservations, maximize/fullscreen behavior and fallback |
| 96 | Monitor-aware layout, HiDPI, fractional scaling and orientation |
| 97 | Frame runtime stability, lifecycle and visual regression gate |
| 98 | Vertical taskbar: running/favorite applications, indicators, groups and actions |
| 99 | Top-left workspace controls and animated workspace transitions |
| 100 | Bottom-left date/time and attached calendar with real events |
| 101 | Taskbar previews, keyboard navigation and drag/reorder integration |
| 102 | Lower-left Control Center trigger and attached bottom-right panel |
| 103 | Notifications, history, Do Not Disturb, quick actions |
| 104 | Mid-right compact Media & Display button and volume/brightness panel |
| 105 | Mid-right Power button, battery/profile controls and session actions |
| 106 | Bottom-center Elvora Start launcher, attached reveal, single Super-key toggle, preserve Super combinations and outside-click close; integrated app, Settings panel and local file/folder search |
| 107 | Top-left Elvora System Menu replacing Kiwi, system shortcuts |
| 108 | Global Menu integration with compatible applications and graceful fallback |
| 109 | Top-center hover Dynamic Notch: clipboard, clock, timers, media, activity slots |
| 110 | Expressive GTK widget library: buttons, switches, input, menus |
| 111 | Cards, widgets, irregular shapes, sidebars and animated tabs |
| 112 | Sliders, progress, dialogs, state transitions and focus accessibility |
| 113 | Component gallery and reduced-motion/contrast regression tests |
| 114 | GDM layout redesign and secure native authentication integration |
| 115 | Expressive login clock, battery, calendar and safe widget privacy rules |
| 116 | Lock screen layout, animations and privacy-preserving widgets |
| 117 | GDM/lock/user-session transitions, fallback and authentication tests |
| 118 | Plymouth expressive boot logo and original animated geometry |
| 119 | Boot progress, low-resolution/fallback and recovery screen |
| 120 | Startup transitions and boot timing, both architectures |
| 121 | GTK3 palette and supported geometry adapter |
| 122 | GTK4/libadwaita theme and shared token integration |
| 123 | Qt5/Qt6 application theme integration |
| 124 | Theme compatibility, accessibility and update-safe packaging |
| 125 | Files: upstream source patch infrastructure, navigation and layout |
| 126 | Files: sidebar, tabs, toolbar and expressive control geometry |
| 127 | Files: animations, functionality parity and regression tests |
| 128 | Settings: source patch infrastructure and navigation |
| 129 | Settings: cards, tabs, panel layout and components |
| 130 | Settings: animations, functionality parity and tests |
| 131 | Calculator: upstream layout and expressive controls |
| 132 | Clocks: layout, timers, alarms and animated states |
| 133 | Weather: widget geometry, transitions and underlying functionality |
| 134 | Calendar and Contacts: layout and expressive components |
| 135 | Gallery/image viewer: layout, controls and transitions |
| 136 | Media players: controls, layouts and animation integration |
| 137 | Text Editor and terminal layout/controls, upstream functionality retained |
| 138 | Utilities: system monitor, disks and other available GNOME tools |
| 139 | Firefox and LibreOffice supported theme integration; no replacement browser |
| 140 | Performance and frame pacing on 60/120/144 Hz and lower-end hardware |
| 141 | Cross-architecture, monitor, application and lock/login regression tests |
| 142 | Final redesign gate: functional parity, visual polish, ISO size and fallback |

## Architecture and migration rules

- Ubuntu 26.04 LTS, GNOME 50/Mutter/Wayland, AMD64 and ARM64, English initially,
  Hatter icons and GTK4/libadwaita remain. Use original Elvora implementation,
  not a copied Caelestia interface; the experimental Hyper branch is independent.
- Shell frame is a single visual perimeter with thicker left/top edges, concave
  joins at attached panels, a centered vertical taskbar, bottom-centered Start,
  top-center global menu, top-left system menu and right-aligned active app name (hover notch retired) and compact 28 px controls
  centered vertically on the right, Media & Display above Power.
- Do not reserve screen space or intercept clicks outside the actual regions
  until the frame renderer is ready. Respect fullscreen, lock, suspend, multiple
  monitors, keyboard focus, motion preference and accessible contrast.
- Native GNOME shell remains available as fallback. Replace existing OpenBar,
  Kiwi, Meowterial, launcher/layout/notification/clipboard providers only when
  their replacement passes functional and lifecycle tests; avoid duplicate
  ownership. Keep existing configuration and runtime behavior in Part 88.
- Explicit user requirement: retire the legacy topbar, Elvora dock and native
  GNOME app-grid launcher from the normal frame session once the vertical
  taskbar, Start, workspace navigation and other replacement controls are
  functional. Retain the native shell as a recovery path, not a duplicate UI.
- Part 106: Elvora Start includes a focused search field when opened with Super,
  with grouped Apps, Settings, and Files results. Settings results launch the
  actual matching GNOME Settings panel (e.g. Wi-Fi, Bluetooth, Display,
  Sound, Power), not a generic settings window. Search local files and folders
  via the existing GNOME Files/SearchProvider or local search index with
  permission-respecting results, no external search or new full-disk index.
  Use async cancellable queries, keyboard navigation, direct activation,
  empty/loading/error states, bounded result counts and a native fallback
  if a provider is unavailable. Close Start upon result activation, outside
  click, Escape, or Super. Test all three result types, provider errors,
  stale queries, privacy, and keyboard navigation before claiming parity.
- Part 88's foundation module is the source for geometry, regions, semantic
  palette and motion. Generated JSON and scoped Shell CSS are installed in the
  ISO. Fixed seed palettes are provisional; dynamic wallpaper extraction is
  Part 89. Spring samples are not a connected compositor animation yet.
- GTK and third-party application source changes use versioned, reviewable
  upstream patches, license preservation, real functionality and parity gates.
  Avoid unsupported global CSS overrides. Keep Firefox and LibreOffice.
- GDM authentication and lock security remain native. No bypass of passwords
  or sensitive content on pre-authentication screens. Plymouth keeps console
  recovery and quiet fallback. No change to encryption, bootloader or installer
  requirements.
- ISO budget: AMD64 must remain at least 500 MB smaller than verified Part 83.
  Do not remove required extensions/applications merely to meet this budget.
- Every part: local gates, CI/build, report the exact commit, actual ISO/VM
  status, limitations and the next part. No untested feature described as complete.
