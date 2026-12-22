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
