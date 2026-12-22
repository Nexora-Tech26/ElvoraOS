# Part 104 — Media & Display

The primary screen receives a compact 28 logical pixel trigger immediately above
the midpoint of the right-hand frame. The lower position is reserved for Part
105 Power. The trigger overlaps the usable desktop by at most 16 logical pixels
at normal geometry; the rest of the right frame remains thin. A panel extends
from the right with the shared concave attachment and motion engine.

- Native GNOME Shell Gvc mixer: 0–100% volume, mute/unmute and active sound
  output switching among currently exposed sinks. Other ports and profiles can
  be configured with the Sound shortcut.
- GNOME Shell 50's native brightness manager: shared brightness for supported
  displays only. Unavailable hardware has a disabled slider, not simulated
  brightness. External displays without supported brightness control remain
  unaffected.
- Accessible native sliders, real values, keyboard focus, sound/display
  shortcuts, palette-aware styling and outside click/Escape to close.
- Mutual exclusion with calendar, Control Center and notification panels.
  On lock/overview/fullscreen/primary-monitor changes the panel closes and
  releases all service subscriptions; it never closes shared Shell services.
- Part 103 ISO run 50909272163 succeeded. Its compressed artifact was
  1,525,697,606 bytes (not a measurement of the uncompressed ISO).
- Local JavaScript gates cover geometry, audio/brightness model, device
  switching, unavailable hardware, cleanup and primary-screen lifecycle.
  Native GNOME runtime and physical hardware need VM/device verification.

Next: Part 105 — compact Power control, battery/profile and session actions.
