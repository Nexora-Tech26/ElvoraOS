# Part 91 — Expressive Shape Library

Eleven original Elvora contours: capsule, soft rectangle, two asymmetric
rectangles, squircle, soft diamond, ellipse, eight-lobe rosette, five-lobe
petal, four-lobe blossom and three-lobe wave. Text buttons, icon buttons and
widgets each have rest, hover, pressed, selected and disabled shape roles.
The separate attached-panel geometry retains the Part 88 concave joins.

The geometry engine takes a width/height in logical pixels and samples 96
ordered radial vertices. Rounded rectangles use exact per-corner radius
intersections; superellipse and radial profiles generate the organic shapes.
Every silhouette has the same topology. Positive convex blend weights keep
morph vertices ordered and permit smooth interpolation between dissimilar
contours. Midpoint quadratic segments are emitted as SVG paths or their
equivalent cubic Cairo curves. Shape-state retargeting retains the currently
displayed weights; resizing recomputes from relative shapes rather than
stale pixel coordinates. Reduced motion completes the state immediately.

The reusable GJS ShapeSurface paints these paths in a noninteractive
St.DrawingArea, uses the Part 90 ActorMotion frame clock for state changes,
and releases Cairo contexts and signals; parent buttons will own focus,
keyboard and activation. CSS fallbacks for Elvora-owned buttons provide
asymmetric rounded shapes when a vector surface cannot be used. The existing
GNOME panel and app layouts are kept intact; component/gallery integration
is Part 92, and the frame renderer is Part 93 onward. No imitation of another
project's proprietary design or unavailable assets is required.

Build generates shapes.json, shapes.css and a vector contact sheet under
/usr/share/elvora/material-expressive, with SVG and rasterized PNG preview
in the ISO workflow artifacts. Runtime modules are packaged in the existing
panel extension and shared data directory. No extra GUI package or network
service is introduced.

Gates verify every shape at six sizes, every ordered morph pair at several
progress values, finite in-bounds coordinates and angular winding, exact
endpoints, concave attachments, retargeting, resizing, reduced motion,
Cairo path emission and mocked St surface disposal. The preview SVG XML
is validated locally; the ISO build also rasterizes with librsvg. Actual
GNOME drawing and final appearance still require VM/physical validation.

Part 88 regression verification: ISO built and booted, plain and LUKS2 VM
install/login checks passed, 1,526,865,920 bytes, 664,322,048 bytes smaller
than Part 83. Part 89 and 90 build status must be checked independently.

Next: Part 92 — Shared Shell and GTK design adapters, functional component
previews and accessibility foundation.
