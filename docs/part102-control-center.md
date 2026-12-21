# Part 102 — Control Center

A dedicated lower-left trigger above the calendar opens a bottom-right panel
joined to the frame with the shared concave contour and motion engine. The
primary monitor owns the panel; its rail space is reserved from the taskbar.
Opening the calendar closes Control Center and vice versa.

Wi-Fi uses NetworkManager devices and WirelessEnabled; Bluetooth uses GNOME
SettingsDaemon RFKill and the native Bluetooth client. The UI displays
confirmed state, hardware availability, blocked and failure states. Changes
use the services' normal D-Bus permission checks. Dark mode writes the native
GNOME color-scheme preference. Native Settings panels provide Wi-Fi network
selection and Bluetooth pairing; All quick settings remains a native fallback.
No duplicate media/brightness/power controls are added ahead of Parts 104–105.

Escape, outside click, session changes, fullscreen, monitor changes and
extension disable close the panel. Keyboard focus can cycle through the tiles
and shortcuts with Tab. Native topbar remains until its coordinated replacement.

Local model and mocked backend/renderer tests cover geometry, binding and
cleanup. Real Wi-Fi/Bluetooth hardware and live GNOME UI require runtime
acceptance testing; no hardware was toggled during development.
