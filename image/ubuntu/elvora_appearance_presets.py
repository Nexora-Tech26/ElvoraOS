"""Appearance profiles deliberately leave monitors, favorites and third-party themes unchanged."""
PRESETS = {
    "Material": {
        "description": "Expressive tonal islands, rounded surfaces and spring-like motion.",
        "taskbar": {"icon-size": 30, "icon-spacing": 8, "island-spacing": 12,
                    "corner-radius": 36, "opacity": 88, "blur-strength": 34,
                    "blur": True, "animations": True, "hover-zoom": True},
        "shell_blur": True,
    },
    "Frosted Glass": {
        "description": "More transparent surfaces, strong blur and rounded capsules.",
        "taskbar": {"icon-size": 34, "icon-spacing": 9, "island-spacing": 12,
                    "corner-radius": 36, "opacity": 55, "blur-strength": 48,
                    "blur": True, "animations": True, "hover-zoom": True},
        "shell_blur": True,
    },
    "Minimal": {
        "description": "Compact icons, quieter motion and nearly opaque surfaces.",
        "taskbar": {"icon-size": 26, "icon-spacing": 5, "island-spacing": 6,
                    "corner-radius": 20, "opacity": 92, "blur-strength": 0,
                    "blur": False, "animations": True, "hover-zoom": False},
        "shell_blur": False,
    },
    "Classic": {
        "description": "Opaque surfaces, restrained corners and no extra motion.",
        "taskbar": {"icon-size": 32, "icon-spacing": 6, "island-spacing": 8,
                    "corner-radius": 10, "opacity": 100, "blur-strength": 0,
                    "blur": False, "animations": False, "hover-zoom": False},
        "shell_blur": False,
    },
}
