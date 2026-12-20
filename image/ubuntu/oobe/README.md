# Part 82 — First boot

Elvora Welcome is a native GTK4/libadwaita application. XDG autostart launches it
only for the installed account identified by Part 81 (not for root, guests or
the live ISO). Closing it without completing leaves setup pending; completion
is stored atomically with mode 0600 under XDG_STATE_HOME. Launch Welcome from
the applications menu to revisit it.

The assistant opens GNOME Wi-Fi settings and GNOME Software's updates page
without collecting credentials or requiring internet. It saves the user's GNOME
color preference, recent-file history, location permission and GNOME Software
background download preference. This does not change apt security-update
policy or override all third-party/custom CSS. No telemetry or passwords are
collected. The default privacy choices are off; app downloads default on.

CI tests the state and settings plan, runs the actual GUI with a memory
GSettings backend under Xvfb, and checks installed-account launch eligibility
on plain and encrypted VM boots. The latter is not a graphical login test.
Physical disk installation remains disabled.
