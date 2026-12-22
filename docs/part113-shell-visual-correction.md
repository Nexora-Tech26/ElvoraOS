# Part 113 — desktop visual correction before Part 114

User feedback: overlapping surfaces, duplicate or outlined taskbar buttons,
incorrect colors and shapes, corner panels that did not meet both frame edges,
and a Start button detached from its expanded panel.

Changes:
- The frame-mode taskbar is an icon-only vertical rail, without inherited
  popup surfaces, backgrounds, frames or launcher duplication. Indicators,
  keyboard focus, drag and window preview interactions remain functional.
- The legacy panel is hidden only when the replacement controls are ready;
  it is restored on fallback, overview, lock or native quick settings.
- The Start tab uses one real Cairo outline from its resting concave tab
  through expansion, with its single button moving with the leading edge.
  The right side has two smaller concave attached tabs with stable anchors.
- Control Center attaches to the bottom-right corner; system menu to the
  top-left corner; calendar keeps the bottom-left corner. All use mirrored
  two-edge concave joins. One open panel at a time; window hover previews
  cannot overlap an open frame panel.
- Maximized window bounds respect the protruding resting tabs. Smaller
  displays have a bounded icon rail or the native fallback rather than a
  duplicate horizontal dock stacked over the frame.
- Neutral graphite/lavender surfaces replace loud frame tints; active
  Material controls have explicit readable light/dark colors. Dynamic
  wallpaper-derived palette generation remains enabled.

The diagnostic raster preview now shows individual real contours instead of
overlapping every test panel in one picture. It is not a screenshot of the
actual GNOME desktop. Geometry and interaction regression gates cover six
logical resolutions; live GNOME visual verification is still required.

This is a correction to Part 113, not a renumbered roadmap part. Next remains
Part 114 — GDM layout redesign and secure native authentication.

### Follow-up: top edge and media

- Elvora logo is anchored in the physical top-left corner. The application menu is centered and the focused app name has a disjoint right-aligned slot. The hover dashboard is no longer instantiated (its service code is retained).
- The media tab opens its attached surface before device discovery. Unavailable audio or brightness is reported inside the panel rather than opening the GNOME top bar.
- Tonal Material surfaces, primary actions and slider colors have distinct light/dark palettes. The native panel lease no longer depends on the hover dashboard or media device availability. Native recovery remains available on session/renderer failure.
- App-specific global menu items still require a real Orbit provider; unsupported apps keep their in-app menus.

The center bar now hosts Orbit's original menu actors, including its fallback commands, instead of a placeholder or copied menu model. These actors return to the native panel on Shell suspension/disable; the focused app name remains separate. Orbit's native menu popup is retained and receives scoped rounded styling.
