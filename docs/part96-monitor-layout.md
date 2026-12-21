# Part 96 — Monitor Layout

Each distinct logical monitor has its own frame actor, four drawing surfaces,
work-area reservation, attached panel controller, palette transition and
fullscreen state. GNOME Shell supplies the logical geometry and monitor
geometry_scale. The stage coordinates are never multiplied by scale: St.DrawingArea
uses Clutter's resource scale and applies Cairo device scaling itself. Changes
to geometry or density rebuild that view; portrait and landscape use the same
geometry engine. Mirrored or geometrically overlapping views are de-duplicated,
preferring the primary output, to avoid duplicate struts.

A topology reconciler keys views by logical rectangle and resource density.
Unchanged views keep their actors and ongoing motion; Monitor references are
refreshed for fullscreen queries even if the numeric monitor index changes.
Disconnected or changed views release their own chrome before new views are
registered. A failed view falls back to native Shell independently.
The temporary preview control is only present on the primary output, not
duplicated on every monitor. Changing primary transfers it without rebuilding
unmodified frame surfaces. Native legacy controls are retained during migration.

Fullscreen is independent per display. Overview hides all visual frames while
reservations remain stable, and the lock/greeter releases all our reservations.
No monitor settings are changed, and no physical pixel dimensions or display
modes are forced.

Node gates cover 100–300% density metadata, portrait, offset/negative logical
coordinates, mirrored and overlapping geometry, density-only updates, primary
changes, hotplug, output removal, fullscreen on a secondary monitor and
partial chrome registration failure. They are geometry and mocked lifecycle
checks, not a physical multi-monitor or HiDPI compositor test. Part 97 adds
the runtime stability and visual regression gate.
