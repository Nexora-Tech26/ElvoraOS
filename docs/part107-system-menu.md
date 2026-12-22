# Part 107 — Elvora System Menu

The primary monitor now has an Elvora logo and chevron in the top-left portion
of the perimeter. The menu opens into the workspace with the shared attached
contour, concave joins, palette contrast and spring motion. It offers installed
system information, Settings, Software, Files, System Monitor and Extensions
shortcuts, plus recent files only when GNOME's privacy preference permits it.
Missing desktop entries are omitted rather than replaced with fake actions.

Session actions use the existing GNOME SystemActions API: lock, suspend,
logout, switch user, restart and power off. Capability changes disable actions
and GNOME retains its native policy checks and confirmation dialogs. System
Monitor is the safe alternative to Kiwi's force-quit shortcut.

The menu closes on selection, Escape, outside click, or another Elvora panel.
Keyboard focus and scrolling work through the actual menu items. The trigger
uses tracked non-strut chrome above the existing topbar until that bar is retired.
The Kiwi extension remains installed as a recovery path, hidden by a reversible
lease only while the new primary menu is present, and restored on lock, overview,
fullscreen, monitor failure or extension disable.

Geometry, capability, shortcut lookup, lifecycle and code syntax gates run
locally and in the image workflow. Actual GNOME screen rendering, native
session dialogs and complete ISO behavior still require VM testing.

Next: Part 108 — Global Menu for compatible applications.
