# Part 97 — Frame Stability
Hidden frames snap to the current palette without repainting perimeter slices
until shown. Duplicate color samples do not redraw; the primary preview's CSS
changes only when contrast polarity changes. Closed panels hide after the
actual spring completion and keep their reusable surface. Cancellation and
retargeting suppress obsolete completion callbacks. Paint faults queue a
single idle fallback, outside Cairo's repaint callback; a stale frame cannot
drop its replacement. Cleanup isolates resource failures.

The Cairo raster gate consumes production JS paths and checks alpha at
corners, the transparent aperture, exact integer-density slice compositing,
monotonic attached-panel coverage and all four edges at 100–200% density.
CI emits a test preview PNG. This is actual Cairo raster testing, not a
GNOME screenshot or proof of compositor performance. Real GPU, fractional
texture compositing and physical monitor validation remain outstanding.
