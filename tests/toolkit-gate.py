#!/usr/bin/env python3
import json
from pathlib import Path
import elvora_ui as ui
from elvora_geometry import gsk_path
from gi.repository import Gtk, Adw, Gio

Adw.init()
context = ui.DesignContext()
try:
    tokens = context.tokens
    assert tokens["geometry"]["inner_radius"] == 16
    assert tokens["geometry"]["outer_radius"] == 22
    for mode in ("dark", "light"):
        css = Path("/usr/share/elvora/design", mode + ".css").read_text()
        assert ".elvora-inset-frame" in css
        assert ".elvora-window-header windowcontrols button.close" in css
        provider = Gtk.CssProvider()
        errors = []
        provider.connect("parsing-error", lambda p, section, error: errors.append(str(error)))
        provider.load_from_path("/usr/share/elvora/design/" + mode + ".css")
        assert not errors, errors
    frame = ui.InsetFrame(context, "Toolkit Gate")
    sidebar = ui.InsetSidebar()
    label = Gtk.Label(label="Test content")
    content = ui.install_inset_content(frame, label, sidebar)
    assert label.get_parent() == content.body
    assert sidebar.split.get_content() == content
    content.set_content(None)
    assert label.get_parent() is None
    content.set_content(label)
    frame.header.bind_sidebar(sidebar)
    assert frame.header.bar.get_decoration_layout() == ":minimize,close"
    frame.set_title("Updated")
    assert frame.title_widget.get_title() == "Updated"
    for w,h,r in [(100,80,22),(12,8,22),(1920,1080,22)]:
        assert gsk_path(w,h,r) is not None
    field = ui.MaterialField("Name", validator=lambda value: None if value else "Required")
    assert not field.validate()
    field.entry.set_text("Elvora")
    assert field.validate()
    for kind in ("password", "search"):
        assert ui.MaterialField("Test", kind).entry is not None
    assert ui.material_switch("Wi-Fi", True).get_active()
    assert ui.material_checkbox("Enabled", True).get_active()
    slider = ui.material_slider("Volume", 0, 100)
    slider.set_value(50)
    assert slider.get_value() == 50
    listing = ui.MaterialList("Settings", selectable=True)
    calls = []
    row = listing.add_row("Network", "Wi-Fi", "network-wireless-symbolic", lambda: calls.append(True))
    listing.rows.select_row(row)
    assert listing.rows.get_selected_row() == row
    row.emit("activated")
    assert calls == [True]
    navigation = ui.MaterialNavigation()
    navigation.add_page("home", "Home", Gtk.Label(label="Home"))
    navigation.add_page("details", "Details", Gtk.Label(label="Details"))
    navigation.navigate("details")
    assert navigation.view.get_visible_page().get_tag() == "details"
    assert navigation.back()
    assert navigation.view.get_visible_page().get_tag() == "home"
    dialog = ui.material_dialog("Delete file?", "This cannot be undone.", "Delete", destructive=True)
    assert dialog.get_default_response() == "cancel"
    assert dialog.get_close_response() == "cancel"
    assert dialog.get_response_appearance("confirm") == Adw.ResponseAppearance.DESTRUCTIVE
    responses = []
    notice = ui.material_dialog("Confirm", "Continue?", on_response=responses.append)
    notice.emit("response", "cancel")
    assert responses == ["cancel"]
    model = Gio.Menu()
    model.append("Open", "app.open")
    menu = ui.material_menu(model)
    assert menu.get_menu_model().get_n_items() == 1
    assert menu.get_popover().has_css_class("elvora-material-menu")
    theme = Gio.Settings.new("org.gnome.desktop.interface").get_string("icon-theme")
    assert theme == "Elvora", theme
    icons = Gtk.IconTheme.new()
    icons.set_search_path(["/usr/share/icons"])
    icons.set_theme_name(theme)
    for name in ("org.gnome.Nautilus", "folder", "org.elvora.Installer", "window-close-symbolic"):
        assert icons.has_icon(name), name
        if not name.endswith("-symbolic"):
            assert (Path("/usr/share/icons") / theme / "scalable/apps" / (name + ".svg")).is_file()
    print("ELVORA_ICONS_RUNTIME_OK")
    print("ELVORA_TOOLKIT_GATE_OK")
finally:
    context.close()

