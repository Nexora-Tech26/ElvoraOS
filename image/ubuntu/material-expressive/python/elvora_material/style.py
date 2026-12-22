"""Validated, scoped GTK CSS generated from Elvora's shared semantic palette."""
import re
from .palette import PAIRS, ROLES, contrast, readable
from .feedback_model import feedback_color

_HEX = re.compile(r"#[a-fA-F0-9]{6}\Z")

def validate_palette(palette):
    if set(palette) != set(ROLES) or not all(isinstance(v,str) and _HEX.fullmatch(v) for v in palette.values()):
        raise ValueError("Invalid Material palette")
    if any(contrast(palette[a],palette[b]) < 4.5 for a,b in PAIRS):
        raise ValueError("Insufficient Material contrast")
    return dict(palette)

def contrast_report(palette):
    """Report the exact semantic colors used by the scoped CSS."""
    p=validate_palette(palette)
    surface=p["surface"]
    focus=feedback_color(p)
    border=p["outline"] if contrast(p["outline"],surface)>=3 else p["muted"]
    return [(f"{bg} / {fg}",p[bg],p[fg],4.5) for bg,fg in PAIRS]+[
        ("Keyboard focus",surface,focus,3.0),
        ("Progress fill",surface,feedback_color(p),3.0),
        ("Control outline",surface,border,3.0),
    ]

def widget_css(palette, motion=True):
    p=validate_palette(palette)
    surface,text,muted,primary,on_primary=(p[n] for n in ("surface","text","muted","primary","onPrimary"))
    border=p["outline"] if contrast(p["outline"],surface)>=3 else muted
    focus=feedback_color(p)
    transition="transition: background-color 180ms ease, color 180ms ease, border-radius 180ms ease;" if motion else "transition: none;"
    css=f"""
.elvora-material .elvora-shape-button {{
    background: transparent; border: 0; padding: 4px; box-shadow: none;
}}
.elvora-material .elvora-shape-button:focus-visible,
.elvora-material .elvora-material-switch:focus-visible,
.elvora-material .elvora-material-input:focus-visible,
.elvora-material .elvora-material-dropdown:focus-visible,
.elvora-material .elvora-material-menu > button:focus-visible {{
    outline: 2px solid {focus}; outline-offset: 2px;
}}
.elvora-material .elvora-material-switch {{
    min-width: 56px; min-height: 32px;
    background-color: {surface}; color: {text};
    border: 2px solid {border}; border-radius: 999px; box-shadow: none; {transition}
}}
.elvora-material .elvora-material-switch slider {{
    min-width: 24px; min-height: 24px;
    background-color: {text}; border: 0; border-radius: 999px; box-shadow: none; {transition}
}}
.elvora-material .elvora-material-switch:checked {{
    background-color: {primary}; color: {on_primary}; border-color: {primary};
}}
.elvora-material .elvora-material-switch:checked slider {{ background-color: {on_primary}; }}
.elvora-material .elvora-material-switch:disabled {{ background-color: {surface}; border-color: {border}; color: {muted}; }}
.elvora-material .elvora-material-switch:disabled slider {{ background-color: {muted}; }}
.elvora-material .elvora-material-input {{
    min-height: 40px; padding: 6px 12px; border-radius: 20px;
    background-color: {surface}; color: {text}; border: 1px solid {border}; box-shadow: none; {transition}
}}
.elvora-material .elvora-material-input:focus-within {{ border-color: {focus}; border-radius: 12px; }}
.elvora-material .elvora-material-input:disabled {{ color: {muted}; }}
.elvora-material .elvora-material-input selection {{ background-color: {primary}; color: {on_primary}; }}
.elvora-material .elvora-material-dropdown > button,
.elvora-material .elvora-material-menu > button {{
    min-height: 40px; padding: 6px 14px; border-radius: 20px;
    background-color: {surface}; color: {text}; border: 1px solid {border}; box-shadow: none; {transition}
}}
.elvora-material .elvora-material-dropdown > button:hover,
.elvora-material .elvora-material-menu > button:hover {{ border-color: {focus}; }}
.elvora-material .elvora-material-dropdown > button:active,
.elvora-material .elvora-material-menu > button:active,
.elvora-material .elvora-material-menu > button:checked {{ border-radius: 12px; background-color: {primary}; color: {on_primary}; }}
.elvora-material .elvora-material-dropdown > button:disabled,
.elvora-material .elvora-material-menu > button:disabled {{ color: {muted}; }}
.elvora-material .elvora-material-popup > contents {{
    border-radius: 24px; padding: 8px; background-color: {surface}; color: {text}; border: 1px solid {border};
}}
.elvora-material .elvora-material-popup modelbutton,
.elvora-material .elvora-material-dropdown row {{ border-radius: 12px; padding: 6px; }}
.elvora-material .elvora-material-popup modelbutton:hover,
.elvora-material .elvora-material-dropdown row:selected {{ background-color: {primary}; color: {on_primary}; }}
.elvora-material .elvora-material-popup modelbutton:disabled {{ color: {muted}; }}
"""
    for role,fg in {"primary":"onPrimary","secondary":"onSecondary","tertiary":"onTertiary","surface":"text"}.items():
        css+=f".elvora-material .elvora-shape-button.{role} label {{ color: {p[fg]}; }}\n"
    css+=f".elvora-material .elvora-shape-button:disabled label {{ color: {text}; }}\n"
    for role,fg in {"primary":"onPrimary","secondary":"onSecondary","tertiary":"onTertiary","surface":"text","frame":"text"}.items():
        css+=f".elvora-material .elvora-preview-swatch.swatch-{role} {{ background-color: {p[role]}; color: {p[fg]}; border-radius: 16px; padding: 6px; }}\n"
    css+=f"""
.elvora-material .elvora-material-card {{
    padding: 18px; border-radius: 24px 12px 24px 24px;
    background-color: {surface}; color: {text};
}}
.elvora-material .elvora-material-card .elvora-card-title {{ font-size: 17px; font-weight: bold; }}
.elvora-material .elvora-material-card .elvora-card-subtitle {{ font-size: 13px; }}
.elvora-material .elvora-material-tile .elvora-tile-caption {{ font-size: 12px; font-weight: bold; }}
.elvora-material .elvora-material-tile .elvora-tile-value {{ font-size: 24px; font-weight: bold; }}
.elvora-material .elvora-material-sidebar {{
    background-color: {p["frame"]}; color: {text};
    border-radius: 24px; padding: 8px; border: 0;
}}
.elvora-material .elvora-material-sidebar list {{ background-color: transparent; color: {text}; }}
.elvora-material .elvora-material-sidebar row {{
    border-radius: 18px; margin: 3px 4px; padding: 9px 10px; {transition}
}}
.elvora-material .elvora-material-sidebar row:hover {{ background-color: {surface}; color: {text}; }}
.elvora-material .elvora-material-sidebar row:selected {{ border-radius: 12px 20px 20px 12px; background-color: {primary}; color: {on_primary}; }}
.elvora-material .elvora-material-sidebar row:focus-visible {{ outline: 2px solid {focus}; outline-offset: 1px; }}
.elvora-material .elvora-material-tabs {{
    background-color: {surface}; border-radius: 24px; padding: 4px;
}}
.elvora-material .elvora-material-tabs button {{
    min-height: 36px; border-radius: 18px; padding: 5px 12px;
    background-color: transparent; color: {text}; border: 0; box-shadow: none; {transition}
}}
.elvora-material .elvora-material-tabs button:hover {{ background-color: {p["frame"]}; color: {text}; }}
.elvora-material .elvora-material-tabs button:checked {{ border-radius: 12px; background-color: {primary}; color: {on_primary}; }}
.elvora-material .elvora-material-tabs button:focus-visible {{ outline: 2px solid {focus}; outline-offset: 1px; }}
"""
    for role,fg in {"primary":"onPrimary","secondary":"onSecondary","tertiary":"onTertiary","surface":"text","frame":"text"}.items():
        css+=f".elvora-material .elvora-material-card.tone-{role} {{ background-color: {p[role]}; color: {p[fg]}; }}\n"
        css+=f".elvora-material .elvora-material-tile.tone-{role} label {{ color: {p[fg]}; }}\n"
    fill=feedback_color(p)
    thumb_border=on_primary if fill==primary else surface
    css+=f"""
.elvora-material .elvora-material-slider {{
    color: {text}; padding: 8px; min-height: 36px;
}}
.elvora-material .elvora-material-slider trough,
.elvora-material .elvora-material-progress trough {{
    background-color: {surface}; border: 1px solid {border}; border-radius: 999px;
    min-height: 10px; box-shadow: none;
}}
.elvora-material .elvora-material-slider highlight,
.elvora-material .elvora-material-progress progress {{
    background-color: {fill}; border: 0; border-radius: 999px;
    min-height: 10px; box-shadow: none;
}}
.elvora-material .elvora-material-slider slider {{
    background-color: {fill}; border: 2px solid {thumb_border}; border-radius: 999px;
    min-width: 24px; min-height: 24px; box-shadow: none; {transition}
}}
.elvora-material .elvora-material-slider:active slider {{ border-radius: 8px; }}
.elvora-material .elvora-material-slider:disabled slider,
.elvora-material .elvora-material-slider:disabled highlight {{ background-color: {muted}; }}
.elvora-material .elvora-material-slider:focus-visible,
.elvora-material .elvora-material-feedback-button:focus-visible,
.elvora-material .elvora-material-dialog button:focus-visible {{
    outline: 2px solid {focus}; outline-offset: 2px;
}}
.elvora-material .elvora-material-progress {{ color: {text}; }}
.elvora-material .elvora-material-status {{
    color: {text}; background-color: {surface}; border: 1px solid {border};
    padding: 12px; border-radius: 20px 10px 20px 20px;
}}
.elvora-material .elvora-material-status .status-success image,
.elvora-material .elvora-material-status .status-busy image {{ color: {fill}; }}
.elvora-material .elvora-material-status .status-error {{ font-weight: bold; }}
.elvora-material .elvora-material-feedback-button,
.elvora-material .elvora-material-dialog button {{ min-height: 36px; border-radius: 20px; {transition} }}
.elvora-material .elvora-material-feedback-button:active,
.elvora-material .elvora-material-dialog button:active {{ border-radius: 12px; }}
"""
    for index,(_,bg,fg,_) in enumerate(contrast_report(p)):
        css+=f".elvora-material .elvora-contrast-sample.pair-{index} {{ background-color: {bg}; color: {readable(bg,fg)}; border-left: 6px solid {fg}; border-radius: 16px 8px 16px 16px; padding: 10px; }}\n"
    return css
