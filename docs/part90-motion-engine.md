# Part 90 — Elvora Motion runtime

The runtime extends the existing Part 88 motion tokens rather than replacing
the design system. The portable `motion.mjs` exposes deterministic, elapsed
time-based damped springs, motion tracks with cancellation/reversal,
vector interpolation (for shape parameters), and linear-light color blending.
The final 20% of a spring uses a smooth settling window so the endpoint and
velocity are exact without a visible terminal discontinuity. Bounded tracks
clamp geometry/opacity overshoot; unbounded tracks can preserve spring bounce.
A retarget starts from the last sampled position and velocity; stopping a track
keeps the sampled position rather than finishing the obsolete target.

The GJS `ActorMotion` adapter uses an actor-bound Clutter Timeline, which
receives the compositor's frame timing instead of polling at a fixed refresh
rate. It disconnects signals, stops outdated timelines and invalidates their
callbacks. It also honors GNOME's enable-animations preference, including
changes during movement, and settles immediately when the actor is unmapped
or the frame clock is unavailable. The adapter exposes same-property reversal
and general scalar/color animation to the future frame/components.

The currently owned calendar accent is the first connected consumer: after
Part 89 publishes a new color, the bridge starts a 500 ms animated transition
when visible (hidden calendar updates immediately). If another extension
changes the calendar inline style, the bridge stops writing and respects that
owner. Lock, disable and actor destruction stop motion and restore owned
visual state. Existing third-party theme/extension behavior is preserved.

Tests cover time samples corresponding to 60/120/144/240 Hz, exact endpoints,
velocity continuity for unbounded tracks, clamped tracks, retargeting/cancel,
reduced motion, linear RGB blending, shape-parameter interpolation, mocked
Clutter lifecycle and palette ownership. This is not a measurement of actual
GPU frame pacing; that requires a live GNOME session on real hardware. Actual
panel rendering, contour morphing, and shape library come in Parts 91–97.

Next: Part 91 — expressive shape library (asymmetric corners, capsules,
scallops, expressive button shapes, and state interpolation).
