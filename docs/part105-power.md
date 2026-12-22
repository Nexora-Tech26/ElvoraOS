# Part 105 — Power

The primary monitor now has a second compact 28 px right-edge button, 8 px
below Media & Display. It reveals a scrollable attached Material Expressive
surface with the common inward corner contour and animation. The full right
edge remains thin; the controls protrude only into their local hit region.

- Real battery percentage, charge state and battery availability via the
  UPower DisplayDevice interface. No invented percentage on a desktop.
- Power saver, Balanced and Performance profiles via the GNOME 50 supported
  PowerProfiles D-Bus service. Unsupported profiles are disabled; the active
  state comes from service replies, not speculative local state.
- Explicit UPower and power-profiles-daemon packages in the ISO.
- Lock, suspend, log out, switch user, restart and power off use the GNOME
  SystemActions singleton and native capability flags, policy, and normal
  session confirmation. Single-user logout is enabled using the supported
  GNOME preference. No direct privileged shutdown commands.
- Power settings shortcut, keyboard focus/tab, outside-click/Escape, mutual
  panel exclusion and cleanup on lock, overview, fullscreen and monitor
  changes. Native GNOME quick settings remains a fallback.
- Tests verify right-edge geometry, battery and profile state, D-Bus failure
  and cancellation, session policy and primary-monitor lifecycle.
- Hardware testing and actual appearance in GNOME remain to be verified.
  Part 104 build was still running when this part was prepared.

Next: Part 106 — Elvora Start, Super toggle, apps/settings/files search.
