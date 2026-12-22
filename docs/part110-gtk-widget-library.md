# Part 110 — Elvora Material Widget Library

Installed importable Python GTK4/libadwaita library: `elvora_material.widgets`.
It reuses the canonical Part 92 component contract, contour interpolation and
semantic wallpaper palettes, not a second geometry implementation.

- MaterialTheme opts one widget subtree into a uniquely scoped CSS provider,
  validates all palette roles and contrast, tracks palette changes and GTK's
  reduced-animation preference, and removes monitors/providers on dispose.
- Text/icon/toggle buttons retain native Gtk.Button/Gtk.ToggleButton semantics
  with animated Cairo contours, measured text, keyboard focus and disabled
  states. The app supplies its own actions.
- Gtk.Switch, Gtk.Entry, Gtk.PasswordEntry, Gtk.DropDown and Gtk.MenuButton
  retain native interactions and assistive roles; rounded geometry, palette,
  focus, checked/disabled states and transitions are app-local.
- Menus consume GMenuModel and optional GActionGroup, retaining nested menus,
  disabled commands, stateful actions and keyboard handling. No simulated
  menus or key synthesis.
- Elvora Components is now a real interactive consumer of the installed
  library rather than the library implementation itself.

Example (inside a GTK application after constructing the window):

```python
from elvora_material.widgets import MaterialTheme, switch, entry, dropdown
theme = MaterialTheme(window)
button = theme.button("Save")
button.connect("clicked", save_handler)
notifications = switch("Notifications", True)
name = entry("Display name", "Enter a name")
density = dropdown("Density", ["Compact", "Comfortable"])
# Add widgets to the window and call theme.dispose() at teardown.
```

The existing standalone Python model and palette are copied unchanged in
functionality into the installed package; the build stages them from the
canonical source files. Applications opt in explicitly; no global GTK
theme override and no changes to upstream application layouts in this part.

Headless tests cover palette validation, scoped selectors, reduced motion,
package structure and model parity. The image build's existing Xvfb gallery
gate now exercises actual native switches, text/password entries, dropdowns,
GAction menu models and cleanup. Live GTK/Wayland rendering still requires
VM testing.

Next: Part 111 — cards, widgets, irregular shapes, sidebars and animated tabs.
