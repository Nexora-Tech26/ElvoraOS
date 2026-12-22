# Part 109 — Elvora Dynamic Notch

A small centered handle opens the attached frame after 180 ms of hover.
The hover panel closes after leaving its region; click/touch or keyboard
activation pins it open. Escape, outside click, other panels, lock, overview
and fullscreen close it. The shared Cairo contour supplies the concave
joins and animated width/depth; dynamic palette and reduced motion use
the same foundation as the other frame panels.

- Clock: actual local time and date, plus 1/5/10/25 minute timer presets.
  A session-scoped timer survives hotplug and panel closure, supports
  start, pause, resume and reset, and posts a GNOME notification on expiry.
  It uses a monotonic elapsed clock, so suspend time is not counted.
- Clipboard: opt-in tab opens a bounded, text-only preview of the already
  installed clipboard provider's favorites and recent history. No new
  capture, persistent store or automatic paste. Private mode hides the
  previews and blocks restoration at the provider itself; entry identity
  is checked against the live linked lists. Closing the panel discards
  preview actors and tokens. Full history and existing shortcuts remain.
- Media: use GNOME Shell 50's existing MPRIS source, choose a playing
  player before paused players, and respect live player capabilities.
  No new D-Bus watcher, external process or fake playback controls.
- Activity: live timer and media slots; external Live Activities integration
  remains a later roadmap feature, not a simulated activity service.

Local geometry, timer, capabilities, monitor lifecycle, patch/bridge and
syntax tests accompany the build. The actual GNOME hover/keyboard experience
and pinned clipboard release must pass the image/VM gates before claiming
full runtime verification.

Next: Part 110 — Expressive GTK widget library.
