# Part 98 — Vertical taskbar

The existing launcher provider moves its native app buttons into the left
frame lane whenever that monitor has an active frame reservation. The shared
capability registry announces successful frames only and rebuilds the launcher
on changes. The vertical taskbar registers no second work-area strut and uses
no second blur or capsule; native app groups, favorites, activation, running
and focused indicators, app menus, pin/unpin, middle-button new window and
overflow remain functional through the preexisting provider. Native menus
open toward the desktop. Navigation accepts up/down and drag positions use
the vertical axis.

The old app-grid button and folder shortcuts remain temporarily within the
vertical group until the dedicated replacement controls land. No separate
bottom dock is drawn while vertical mode is available. If a frame is disabled,
fails, or its dimensions cannot safely fit configured content, the provider
returns to its legacy bottom layout; native GNOME dash recovery remains
available if that provider fails. Topbar replacement is still later.
The temporary frame preview is retired.

Tests validate lane geometry, capacity, publication/revocation, source
wiring and existing provider regressions. Real GNOME vertical layout and
interaction need graphical acceptance; tests do not assert physical rendering.
