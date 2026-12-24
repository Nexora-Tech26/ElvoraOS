"""Elvora Material Expressive semantic colors, independent of GTK and GNOME."""
from collections import Counter
import colorsys
import re

HEX = re.compile(r"#[0-9a-fA-F]{6}\Z")
ROLES = ("background", "surface", "frame", "primary", "onPrimary",
         "secondary", "onSecondary", "tertiary", "onTertiary",
         "text", "muted", "outline")
PAIRS = (("primary", "onPrimary"), ("secondary", "onSecondary"),
         ("tertiary", "onTertiary"), ("surface", "text"),
         ("surface", "muted"), ("background", "text"), ("frame", "text"))
DEFAULT_SEED = "#9972C9"


def rgb(value):
    if not isinstance(value, str) or not HEX.fullmatch(value):
        raise ValueError("Invalid RGB color")
    return tuple(int(value[i:i+2], 16) for i in (1, 3, 5))


def hex_rgb(values):
    return "#" + "".join(f"{max(0, min(255, round(v))):02X}" for v in values)


def luminance(value):
    channels = [v / 255 for v in rgb(value)]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in channels]
    return sum(a * b for a, b in zip(linear, (.2126, .7152, .0722)))


def contrast(a, b):
    hi, lo = sorted((luminance(a), luminance(b)), reverse=True)
    return (hi + .05) / (lo + .05)


def wallpaper_seed(pixels):
    """Choose a populated, chromatic cluster; transparent samples are ignored."""
    bins = Counter()
    for pixel in pixels:
        if len(pixel) not in (3, 4) or any(type(v) is not int or not 0 <= v <= 255 for v in pixel):
            raise ValueError("Invalid image pixel")
        if len(pixel) == 4 and pixel[3] < 128:
            continue
        r, g, b = pixel[:3]
        # Quantization reduces noise and provides a stable approximate seed.
        key = (r // 16, g // 16, b // 16)
        bins[key] += 1
    if not bins:
        return None
    def score(item):
        key, count = item
        color = tuple(min(255, v * 16 + 8) for v in key)
        _, light, saturation = colorsys.rgb_to_hls(*(v/255 for v in color))
        chroma = saturation * (1 - abs(2 * light - 1))
        return count * (.12 + chroma ** .8) * (1 if .08 < light < .94 else .2)
    key, _ = max(sorted(bins.items()), key=score)
    seed = tuple(min(255, v * 16 + 8) for v in key)
    return hex_rgb(seed)


def tone(hue, saturation, light):
    return hex_rgb(v*255 for v in colorsys.hls_to_rgb(hue % 1, light, saturation))


def readable(background, preferred):
    if contrast(background, preferred) >= 4.5:
        return preferred
    return max(("#000000", "#FFFFFF"), key=lambda c: contrast(c, background))


def tonal_palette(seed, mode):
    if mode not in ("light", "dark"):
        raise ValueError("Invalid color mode")
    h, _, s = colorsys.rgb_to_hls(*(v/255 for v in rgb(seed)))
    # Neutral wallpaper remains neutral with a subtle colored accent.
    s = max(.18, min(.68, s))
    neutral = min(.20, .09 + s*.20)
    dark = mode == "dark"
    p = {
        "background": tone(h, neutral, .095 if dark else .97),
        "surface": tone(h, neutral, .15 if dark else .93),
        "frame": tone(h, neutral, .125 if dark else .89),
        "primary": tone(h, s, .80 if dark else .34),
        "secondary": tone(h+.10, s*.62, .79 if dark else .33),
        "tertiary": tone(h-.13, s*.73, .81 if dark else .34),
        "text": tone(h, neutral, .94 if dark else .12),
        "muted": tone(h, neutral, .75 if dark else .30),
        "outline": tone(h, neutral, .58 if dark else .43),
    }
    for role, on in (("primary","onPrimary"),("secondary","onSecondary"),("tertiary","onTertiary")):
        p[on] = readable(p[role], tone(h, neutral, .12 if dark else .98))
    for role, on in PAIRS:
        if contrast(p[role], p[on]) < 4.5:
            raise ValueError("Palette contrast gate failed: " + role + "/" + on)
    return p


def build_palette(seed, mode, defaults=None):
    if mode not in ("dark", "light"):
        raise ValueError("Invalid mode")
    source = "wallpaper" if seed else "fallback"
    seed = seed or DEFAULT_SEED
    rgb(seed)
    palettes = {m: tonal_palette(seed, m) for m in ("dark","light")}
    if source == "fallback" and defaults:
        for m in palettes:
            candidate = defaults.get(m, {})
            if set(candidate) == set(ROLES) and all(HEX.fullmatch(v) for v in candidate.values()) and all(
                    contrast(candidate[a], candidate[b]) >= 4.5 for a,b in PAIRS):
                palettes[m] = candidate.copy()
    return {"version":1, "source":source, "seed":seed, "mode":mode,
            "palettes":palettes, "active":palettes[mode]}


def sweet_palette(mode):
    result = build_palette("#A768FF", mode)
    result["palettes"]["dark"].update(background="#161124", frame="#241832",
        surface="#302040", primary="#D1A5FF", onPrimary="#28133F", text="#F8EEFF",
        muted="#D3BCD9", outline="#AE87CE")
    return result


def accessible_palette(result):
    """Provide deterministic high contrast pairs for consumers including Qt."""
    palettes = {}
    for mode in ("light", "dark"):
        dark = mode == "dark"
        bg, fg = ("#000000", "#FFFFFF") if dark else ("#FFFFFF", "#000000")
        accent = "#FFFF00" if dark else "#000080"
        palettes[mode] = dict(background=bg, surface=bg, frame=bg, text=fg,
                              outline=fg, muted=fg, primary=accent, secondary=accent,
                              tertiary=accent, onPrimary=bg, onSecondary=bg, onTertiary=bg)
    return dict(result, palettes=palettes, active=palettes[result["mode"]])


def gtk_css(p):
    roles = {"window_bg_color":"background", "window_fg_color":"text",
             "view_bg_color":"surface", "view_fg_color":"text",
             "headerbar_bg_color":"frame", "headerbar_fg_color":"text",
             "accent_color":"primary", "accent_bg_color":"primary",
             "accent_fg_color":"onPrimary"}
    return "/* Elvora generated palette; opt-in import, not global override. */\n" + "".join(
        f"@define-color {key} {p[role]};\n" for key, role in roles.items())


def shell_css(p):
    return ("/* Elvora-owned future expressive component classes only. */\n"
            f".elvora-expressive-panel {{ background-color: {p['surface']}; color: {p['text']}; }}\n"
            f".elvora-expressive-button:checked {{ background-color: {p['primary']}; color: {p['onPrimary']}; }}\n")
