# Part 92 — Shared Shell and GTK design adapters

The canonical JavaScript component contract references Part 88 tokens, Part 89
semantic palette roles, Part 90 spring settings and Part 91 geometry/state
mappings. The build generates components.json for both toolkits and parity
fixtures for tests. Controls define accessible names, minimum interactive
dimensions (48 logical pixels or larger), primary/secondary/tertiary role
and matching foreground with checked contrast. State priority is disabled,
pressed, selected, hover, resting.

- Shell: ExpressiveButton is a reusable native St.Button, with a noninteractive
  ShapeSurface as its background and native focus/toggle/click semantics. It
  binds semantic colors, forwards state changes to the shape motion adapter,
  cancels and cleans up on destruction. Scoped focus style does not modify
  existing desktop controls. The new frame will consume this adapter beginning
  with the next stages; no duplicate legacy panels are activated here.
- GTK4/libadwaita: Python gtk_model consumes the generated JSON, implements the
  same 96-point contour math and spring timing, and verifies parity against
  the JS reference. Native GTK buttons and toggle buttons use a Cairo drawing
  surface for the shape background, with explicit accessible labels, keyboard
  focus, hover/pressed/selected/disabled state and real activation handlers.
  It uses GTK tick callbacks and respects gtk-enable-animations. Resize and
  retarget reuse shape weights. No global user GTK CSS file is overwritten.
- A small **Elvora Components** gallery is installed in the app launcher. It
  provides interactive primary/icon/toggle and disabled controls, palette mode
  selection, current semantic color swatches, and a live read-only watch on
  wallpaper palette changes. The gallery is a preview, not a system settings
  app; it makes no changes to system appearance configuration.
- The package adds python3-gi-cairo for native Cairo binding. Build preflight
  checks JS and Python adapters, actual rendered geometry parity on 33
  fixtures, spring sample parity, simulated Shell native button lifecycle and
  accessible control state/contrast. A GTK runtime test under Xvfb within
  the ISO chroot checks actual native widgets, click/toggle, mode switching
  and Cairo rendering. Local workspace does not have GTK4 introspection or
  Xvfb; the GUI test must be confirmed by Actions.
- Part 92 completes the foundation stage, not the finished desktop; full
  geometric shell rendering and application layout patches are future stages.
  Keep the existing GNOME shell available and preserve ISO/installer gates.

Next: Part 93 — Frame Renderer. Implement the continuous Elvora screen
perimeter with thicker left/top edges and the inward rounded desktop contour;
frame geometry and fallback first, attached expanding panels in Part 94.
