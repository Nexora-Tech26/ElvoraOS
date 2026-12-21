# Part 100 — Frame clock and calendar

The primary monitor's left lower frame has a 24-hour clock and short date.
Clicking it opens the inward-rounded attached calendar surface. Escape and
outside clicks close it. The native GNOME calendar grid and calendar-server
event source supply actual connected account events, including empty/loading
states. Long titles are ellipsized and the list is bounded to the available
height; no synthetic calendar events are supplied.

The rail reserves space for the vertical taskbar. Fullscreen, session changes,
monitor rebuilds and extension disable retain the frame's existing fallback
and cleanup contracts. The native date-menu container is hidden only when the
frame calendar is visible and the separate notification menu is attached;
otherwise its previous visibility is restored. The legacy shell is not removed
yet. Part 106 will make the single Super key toggle Elvora Start.

Validation: geometry, DST-safe day ranges, native clock visibility leasing,
mocked calendar event lifecycle and renderer integration gates. Real graphical
GNOME session behavior and connected calendar accounts require runtime testing.
