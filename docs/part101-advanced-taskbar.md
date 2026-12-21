# Part 101 — Advanced taskbar

Hover over a running application for 280 ms to show a non-modal window
preview; pointer travel to the panel has a 240 ms grace period. A grouped
primary click or F6 on a focused app opens the keyboard-accessible chooser.
Single-window clicks, middle-click new window and right-click app actions
remain available. Previews list real windows, live compositor clones when
mapped, and app icons for minimized/unavailable actors. Up/Down and Tab move
between preview items; Escape closes and restores focus from keyboard mode.

Ctrl+Up/Down in vertical mode (Ctrl+Left/Right in legacy mode) reorders visible
favorites while preserving other favorite IDs. Existing native DND remains
available and clears its marker on cancellation. Drag, context menus,
monitor rebuild, overview, fullscreen, lock and extension disable release
previews and timers. No separate bottom dock is introduced. Native GNOME
launcher fallback and the legacy app-grid trigger remain until Part 106.

Preview layout and interaction lifecycle have local mock tests, not a live
GNOME session test. The next part is Control Center.
