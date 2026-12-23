# Part 116 — Frame refinement and lock-screen privacy

- Remove clipboard history from the installed extension manifest, enabled
  extension list and image packaging. Remove the indicator, its reserved
  global-menu slot and dormant notch history tab. The normal system
  clipboard and copy/paste actions are unchanged.
- Downloads, Pictures and Documents open through an original attached
  Material surface, using shared concave attachment geometry, the current
  frame palette, animated reveal/retraction, keyboard navigation and a
  bounded asynchronous directory query. Cancel pending queries on close,
  and close when a different frame panel opens, on overview entry,
  lock, full-screen or monitor changes. Outside a working framed rail,
  retain the native folder popup as an accessible fallback.
- The workspace transition uses a stable destination-dependent shape,
  directional offset, continuous rounded-to-expressive morph and edge
  fade. It is shorter, does not play in overview or at lock, and respects
  reduced motion. Mutter still controls workspace movement.
- Power uses consistent icon sizes, theme fallbacks, a moon for sleep,
  an AC adapter for desktops without batteries and quieter profile tiles.
- Disable lock-screen notifications by default; keep GNOME authentication
  and ordinary desktop notifications intact. Do not delete pre-existing
  personal clipboard data from an installed system.
- Preserve the Part 115 installer changes; bump the ISO and existing
  smoke-test paths to Part 116. Source/model gates include six screen
  geometries and session contracts. Runtime appearance and frame pacing
  still require a test in GNOME on the resulting ISO.

Next: Part 117, further lock-screen and first-boot polish; verify installation
through a disposable VM and collect visual regressions before expanding scope.
