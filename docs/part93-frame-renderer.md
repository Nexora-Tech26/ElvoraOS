# Part 93 — Frame Renderer

A native GNOME Shell Cairo renderer is activated by the existing panel-layout
extension. The original Elvora tokens define the 64/40/12/12 logical-pixel
left/top/right/bottom perimeter and 24 pixel inward-rounded desktop opening.
Four non-overlapping drawing surfaces limit texture area; they share one
counter-wound path. The frame uses the active wallpaper palette, validated
fallback colors, and the existing reduced-motion-aware color transition.

This is the primary-monitor visual stage, not a finished replacement desktop.
It is nonreactive, hides in lock/greeter, overview and fullscreen, and cleans
up actors and signals on disable. It sits above windows but below existing
chrome; until Part 95 reserves work area, normal windows can visually extend
under the border. No existing app launch or session control is removed.
Monitor-aware work area and full multi-monitor support remain Parts 95–96.

Part 92's installed-shell gate rejected its own transparent button backing.
The check now exempts only that exact declaration in the exact custom selector,
not global theme overrides. Part 91's secure-boot VM reached its secure live-root
marker but missed the encryption success marker before timeout; retain the
strict test and rerun rather than claiming secure boot regression resolved.

Next: Part 94 adds attached-panel contours and concave animated joins. Later,
replace the legacy topbar, dock and native app-grid only after parity tests.
