# Part 121 — GTK3

New profiles use Elvora-Material, with a dark Adwaita fallback before login. The wallpaper palette service generates GTK3 light and dark styles under the user's XDG data directory. Two alternating theme names allow GTK clients to reload after an atomic update. A custom theme or HighContrast takes priority. Existing user stylesheets remain untouched.

The overlay covers header bars, lists, sidebars, selection, buttons, linked groups, inputs, switches, scales and progress bars. Applications with custom rendering or sandboxed theme access may keep their own styling. GTK4 and libadwaita integration belongs to Part 122.
