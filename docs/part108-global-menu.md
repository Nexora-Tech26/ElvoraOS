# Part 108 — Global Menu

The primary frame owns a compact app-name trigger immediately to the right of
Elvora System Menu, clear of the future center notch. It opens an attached
Material Expressive panel with concave joins, palette contrast, shared motion,
nested sections, shortcut labels, check/radio indicators, disabled entries and
keyboard navigation.

The original Orbit extension and its pinned D-Bus daemon remain the backend.
A small source-verified build patch exposes its live menu model and refresh
hook. App-specific native exported menus and reviewed shortcut mappings use
the provider's existing real activation callbacks; the UI labels shortcut
categories rather than pretending they are native exported menus. Generic
desktop fallback and applications' in-window menus remain available when no
specific provider menu exists. No extra global keyboard injection is added.

Window switches close the menu and discard old native menu trees. Stale
request IDs are rejected; provider loss clears menus. Actions are revalidated
against the exact focused window, provider identity, current model source,
item path, signature and enabled state before dispatch. Native provider
containers are leased only while the replacement is visible and restored on
lock, overview, fullscreen, failure, hotplug or extension shutdown.
Provider availability is refreshed every 250 ms on an active primary display;
there is no polling while the frame is hidden.

Local geometry, nested selection, provider absence, stale/disabled actions,
primary-monitor lifecycle and JS syntax gates run alongside the existing
ISO tests. The patched pinned upstream files were syntax-checked. Actual
GNOME rendering and per-app menu compatibility remain VM test requirements.
Apps with no exported menu or shortcut map retain their own controls; not
all Wayland apps export complete menu models.

Next: Part 109 — top-center hover Dynamic Notch.
