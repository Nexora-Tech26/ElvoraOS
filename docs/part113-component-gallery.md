# Part 113 — Elvora Components / regression coverage

Elvora Components now has four real pages: Controls, Layouts, Feedback,
and Appearance. Palette selection is synchronized between the Controls
and Appearance pages. Appearance includes a local reduced-animation
preview and ten live contrast checks, including text, focus, progress
and outlines. Each swatch is generated from the same semantic colors
as the widget CSS; ratios use the shared palette contrast calculation.
The preview does not write system preferences and restores the original
process animation setting when the gallery closes.

Regression coverage:
- Default palettes and 12 wallpaper seeds in both modes (26 palettes).
- Compare normal and reduced-motion CSS and reject invalid palettes.
- Verify native accessible slider and progress roles using GTK's test
  accessibility backend, not the disabled backend used by Part 112.
- Check keyboard focus, mapped frame-clock progress, pulse cancellation,
  disabled animation, actual dialog close response and disposal in the
  target GTK/libadwaita GUI test.
- Protect the builder's host devices if a chroot fails to unmount: inspect
  mount targets before recursive removal and preserve mounted work trees.

Part 112's ISO build failed at the gallery's accessibility-role assertion
while GTK_A11Y=none was configured. Part 113 uses GTK_A11Y=test for the
gallery; the assertion remains active. A failed build also left a mounted
device subtree, so mount-aware cleanup is now mandatory. The target image
must pass all existing installation, encryption, live boot, and size gates.

Next: Part 114 — GDM layout redesign and secure native authentication.
