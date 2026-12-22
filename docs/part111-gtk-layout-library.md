# Part 111 — Elvora Material layout library

The existing importable GTK4 widget library now provides native cards,
irregular metric tiles and animated navigation primitives.

- `card(title, subtitle, role, child)` returns a native Gtk.Box with an
  asymmetric Material surface. Any native GTK content may be appended.
- `theme.shape_tile(title, value, shape, role)` returns a controller with a
  Gtk.Overlay widget and the shared 96-point Cairo contour. `set_shape`
  retargets from the current animated contour; `set_value` updates the
  accessible readout. Compact labels are bounded to the tile center.
- `theme.sidebar()` uses Gtk.StackSidebar/Gtk.Stack and a Gtk.Revealer so
  an application can collapse its navigation without destroying page state.
- `theme.tabs()` uses a real Gtk.StackSwitcher and a directional stack
  transition. Native keyboard navigation, selection and page ownership remain
  in GTK. Both navigation controllers support validated named pages and
  programmatic selection, with reduced-motion duration set to zero.
- Palette styling remains per-theme/subtree. Tiles and navigation register
  with the theme's lifecycle so callbacks and frame-clock ticks are cleaned up.

The Elvora Components gallery now has a working sidebar with Controls and
Layouts pages. The Layouts page includes a card with a real shape-change
button, two changing metric tiles and three functional animated tabs.
All examples are local previews; no system data or preferences are modified.

Example:

```python
from elvora_material.containers import card
from elvora_material.widgets import MaterialTheme
theme = MaterialTheme(window)
tabs = theme.tabs()
tabs.add_page("overview", "Overview", card("Overview"))
tabs.add_page("details", "Details", card("Details"))
window.set_content(tabs.widget)  # Adw.ApplicationWindow
# Call theme.dispose() during teardown.
```

Local gates verify shape continuity, bounded geometry, palette contrast,
reduced motion, packaging and navigation contracts. The ISO's actual GTK
gallery gate exercises page switching, sidebar collapse, tile morphing,
reduced motion and disposal. No upstream app layouts were changed in this
part; those migrations follow later in the roadmap.

Next: Part 112 — sliders, progress, dialogs, state transitions and focus accessibility.
