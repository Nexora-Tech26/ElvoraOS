# Part 95 — Work Area

The primary-monitor frame now registers four transparent, nonreactive native
GNOME Shell chrome actors with affectsStruts=true and trackFullscreen=false.
Each spans its full edge so GNOME Shell 50 classifies edges unambiguously.
Mutter applies these work-area reservations to maximization, tiling and normal
placement rather than us forcibly moving application windows. A small
corner-safe inset (ceil(r*(1-1/sqrt(2)))) keeps rectangular window corners
inside the inward-rounded opening. Existing native panel/dock struts keep
their independent ownership; their larger margins may still take precedence
until the migration replaces them.

Fullscreen and overview hide the visual frame while keeping reservations
stable to prevent background maximized windows from bouncing. Mutter's
fullscreen behavior bypasses the work area. Locked/greeter sessions release
our struts and restore them on return. Monitor rebuild, disable, and
partial registration failure remove only Elvora's own actors. On registration
failure the whole frame is removed and the native Shell layout remains usable.
No direct workspace strut rewrites, window movement hooks, or app changes.

Manual floating-window movement is not forcibly constrained. The visual
frame remains primary-monitor only in this stage. Part 96 adds all-monitor
layout, HiDPI, fractional scaling and orientation. Part 97 adds deeper runtime
visual tests. Geometry and lifecycle tests use mocked chrome registration;
a real GNOME graphical maximization check is still required.
