# Part 94 — Attached panel contours

Original Elvora vector geometry produces tangent concave joins against all four
straight portions of the inner frame. Attachment positions are clamped away from
rounded screen corners; anchors start/center/end share one coordinate transform.
A two-logical-pixel overlap prevents gaps with the palette-matched frame.

The native AttachedPanel surface animates depth and length with the existing
frame-clock spring. Direction reversals preserve the current rendered value;
reduced-motion uses the existing runtime preference. The panel only allocates
its own bounding texture, receives no pointer input, and is destroyed on
monitor change or extension teardown. Lock, greeter, overview and fullscreen
reset the preview, including its toggle state.

The small accessible ellipsis toggle on the left frame demonstrates opening and
closing a real attached contour. It is temporary, not a Start replacement or a
functional calendar. The all-edge API is available to later panel providers.
No existing dock, launchpad or topbar is removed yet. Part 95 reserves work
areas so normal maximized windows stop extending underneath the decorative
frame. Part 96 completes multi-monitor ownership.

Tests cover all edge/anchor combinations, bounded geometry at small/large
and portrait sizes, tangent joins, animated reversal, color updates and teardown.
The native Shell implementation still needs a visual/run-time check in GNOME.
