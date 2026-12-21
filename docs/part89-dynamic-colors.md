# Part 89 — Dynamic Semantic Color Engine

The Elvora Material Expressive palette service runs as the normal GNOME user
from an XDG autostart entry. It listens for wallpaper URI and color-scheme
changes, coalesces events for 350 ms, and samples the selected local image at a
maximum of 64 × 64 pixels using GdkPixbuf. Transparent samples are ignored;
quantized color clusters favor populated chromatic colors. Both semantic
palettes are generated from the same seed. No network, root access, wallpaper
copy or wallpaper path is written to the output.

- Dark mode uses the dark wallpaper when available, falling back to the light
  URI. Light mode uses the light wallpaper. Missing, inaccessible, remote,
  unsupported wallpaper types (including XML slideshows), empty/transparent
  images and over-64 MiB image files use the Part 88 fallback palette.
- Contrast is checked for semantic text/foreground pairs (minimum 4.5:1).
  The tonal algorithm is Elvora's own HLS-based implementation, not Google's
  Material Color Utilities/HCT and not a clone of another shell.
- Output is under XDG_STATE_HOME/elvora/material-expressive (default
  ~/.local/state/elvora/material-expressive), with atomically replaced
  palette.json, gtk.css and shell.css. JSON is the commit signal and contains
  version, source, seed, mode, both palettes and the active palette. The
  files are user-private. A single watcher per state directory is enforced.
- The existing panel-layout extension watches the JSON and applies only a
  validated accent outline to its owned calendar actor. No other extension's
  inline style is overwritten. On lock/disable/actor replacement, it restores
  its owned style. This is a conservative visual integration, not the new frame.
- GTK and Shell CSS assets are generated for the upcoming Elvora adapters;
  existing application CSS and Meowterial/OpenBar themes remain untouched
  until their replacement has functional parity. Full palette application,
  motion and new frame integration are future parts. Wallpaper file content
  changed in place without a settings event is not monitored in this part.
- Tests: deterministic extraction, 216 RGB seeds × light/dark, contrast,
  transparent/invalid/non-local inputs, atomic publication, GdkPixbuf PNG
  extraction self-test and simulated Shell lifecycle. A live GNOME wallpaper
  change and visual behavior must still be verified in the ISO/VM.

Next: Part 90 — Elvora Motion runtime, including cancellable spring and shape
transitions, reduced-motion handling, and refresh-rate-aware frame pacing.
