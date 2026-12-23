"""Simulazione HTML dei widget Android Habix Home (RemoteViews).

Non è un mockup disegnato a mano: l'HTML viene generato parsando i file
reali dell'app (``res/layout/widget_*.xml``, ``res/drawable/*.xml`` per
sfondi/icone vettoriali, ``res/xml/*_info.xml`` per le dimensioni 4×2).
Se un layout cambia (padding, testi, colori, struttura), lo screenshot
cambia e il diff lo segnala. I testi dinamici sono fittizi e arrivano
dallo scenario, indicizzati per ``android:id``.

Sottoinsieme supportato (quello usato dai tre widget 4×2): LinearLayout
verticale/orizzontale con weight, TextView, ImageView con vector drawable,
background shape (solid/corners/stroke), gravity, padding/margin in dp,
textSize in sp (1dp = 1px CSS, font scale 1.0), maxLines + ellipsize.
"""
from __future__ import annotations

import html
import re
import xml.etree.ElementTree as ET
from pathlib import Path

ANDROID = "{http://schemas.android.com/apk/res/android}"


def _attr(el: ET.Element, name: str, default: str = "") -> str:
    return el.get(f"{ANDROID}{name}", default)


def _dp(value: str, default: float = 0.0) -> float:
    m = re.match(r"(-?[\d.]+)(dp|sp|px)?", value or "")
    return float(m.group(1)) if m else default


def _px(value: float) -> str:
    return f"{value:g}px"


def _color(value: str) -> str:
    """#AARRGGBB / #RRGGBB Android -> rgba()/#RRGGBB CSS."""
    v = (value or "").strip()
    if re.fullmatch(r"#[0-9A-Fa-f]{8}", v):
        a = int(v[1:3], 16) / 255
        r, g, b = (int(v[i:i + 2], 16) for i in (3, 5, 7))
        return f"rgba({r},{g},{b},{a:.3f})"
    return v or "transparent"


def widget_size(confirm_root: Path, info_name: str) -> tuple[int, int]:
    """Dimensioni nominali 4×2 da *_info.xml (minWidth/minHeight)."""
    root = ET.parse(confirm_root / "app/src/main/res/xml" / info_name).getroot()
    return int(_dp(_attr(root, "minWidth"))), int(_dp(_attr(root, "minHeight")))


def _drawable_css(confirm_root: Path, ref: str) -> str:
    name = ref.removeprefix("@drawable/")
    path = confirm_root / "app/src/main/res/drawable" / f"{name}.xml"
    if not path.exists():
        return ""
    root = ET.parse(path).getroot()
    if root.tag != "shape":
        return ""
    css = []
    solid = root.find("solid")
    if solid is not None:
        css.append(f"background:{_color(_attr(solid, 'color'))}")
    gradient = root.find("gradient")
    if gradient is not None:
        # angle Android: 0 = sinistra->destra, cresce antiorario;
        # CSS: 90deg = sinistra->destra, cresce orario.
        angle = float(_attr(gradient, "angle", "0") or 0)
        css_angle = (90 - angle) % 360
        stops = [_color(_attr(gradient, "startColor"))]
        if _attr(gradient, "centerColor"):
            stops.append(_color(_attr(gradient, "centerColor")))
        stops.append(_color(_attr(gradient, "endColor")))
        css.append(f"background:linear-gradient({css_angle:g}deg,"
                   f"{','.join(stops)})")
    corners = root.find("corners")
    if corners is not None:
        css.append(f"border-radius:{_px(_dp(_attr(corners, 'radius')))}")
    stroke = root.find("stroke")
    if stroke is not None:
        css.append(
            f"border:{_px(_dp(_attr(stroke, 'width'), 1))} solid "
            f"{_color(_attr(stroke, 'color'))}")
    return ";".join(css)


def _vector_svg(confirm_root: Path, ref: str, size_px: float) -> str:
    name = ref.removeprefix("@drawable/")
    path = confirm_root / "app/src/main/res/drawable" / f"{name}.xml"
    if not path.exists():
        return ""
    root = ET.parse(path).getroot()
    vw = _attr(root, "viewportWidth", "24")
    vh = _attr(root, "viewportHeight", "24")
    paths = []
    for p in root.iter("path"):
        fill = _color(_attr(p, "fillColor", "#00000000"))
        stroke = _attr(p, "strokeColor")
        attrs = [f'd="{html.escape(_attr(p, "pathData"))}"',
                 f'fill="{fill}"']
        if stroke:
            attrs.append(f'stroke="{_color(stroke)}"')
            attrs.append(f'stroke-width="{_attr(p, "strokeWidth", "1")}"')
            attrs.append(f'stroke-linecap="{_attr(p, "strokeLineCap", "butt")}"')
            attrs.append(f'stroke-linejoin="{_attr(p, "strokeLineJoin", "miter")}"')
        paths.append(f"<path {' '.join(attrs)}/>")
    return (f'<svg width="{_px(size_px)}" height="{_px(size_px)}" '
            f'viewBox="0 0 {vw} {vh}" aria-hidden="true">'
            f"{''.join(paths)}</svg>")


def _box_css(el: ET.Element, parent_orientation: str) -> list[str]:
    css = ["box-sizing:border-box"]
    width = _attr(el, "layout_width")
    height = _attr(el, "layout_height")
    weight = float(_attr(el, "layout_weight", "0") or 0)
    if parent_orientation == "horizontal":
        if weight:
            css.append(f"flex:{weight:g} 1 0")
            css.append("min-width:0")
        elif width == "match_parent":
            css.append("flex:1 1 auto")
        elif width == "wrap_content":
            css.append("flex:none")
        elif width:
            css.append(f"width:{_px(_dp(width))}")
            css.append("flex:none")
        if height == "match_parent":
            css.append("align-self:stretch")
        elif height not in ("", "wrap_content"):
            css.append(f"height:{_px(_dp(height))}")
    else:
        if weight:
            css.append(f"flex:{weight:g} 1 0")
            css.append("min-height:0")
        elif height == "match_parent":
            css.append("flex:1 1 auto")
        elif height not in ("", "wrap_content"):
            css.append(f"height:{_px(_dp(height))}")
            css.append("flex:none")
        if width == "match_parent":
            css.append("align-self:stretch")
        elif width not in ("", "wrap_content"):
            css.append(f"width:{_px(_dp(width))}")
    for side, prop in (("Start", "left"), ("End", "right"),
                       ("Top", "top"), ("Bottom", "bottom")):
        pad = _attr(el, f"padding{side}")
        if pad:
            css.append(f"padding-{prop}:{_px(_dp(pad))}")
        margin = _attr(el, f"layout_margin{side}")
        if margin:
            css.append(f"margin-{prop}:{_px(_dp(margin))}")
    return css


def _render(el: ET.Element, confirm_root: Path, texts: dict[str, str],
            parent_orientation: str = "vertical") -> str:
    tag = el.tag.split("}")[-1]
    css = _box_css(el, parent_orientation)
    bg = _attr(el, "background")
    if bg.startswith("@drawable/"):
        drawable = _drawable_css(confirm_root, bg)
        if drawable:
            css.append(drawable)
    view_id = _attr(el, "id").removeprefix("@+id/").removeprefix("@id/")

    if tag == "LinearLayout":
        orientation = _attr(el, "orientation", "horizontal")
        css.append("display:flex")
        css.append(f"flex-direction:"
                   f"{'column' if orientation == 'vertical' else 'row'}")
        gravity = _attr(el, "gravity")
        if "center_vertical" in gravity and orientation == "horizontal":
            css.append("align-items:center")
        if "center_horizontal" in gravity and orientation == "vertical":
            css.append("align-items:center")
        children = "".join(
            _render(child, confirm_root, texts, orientation)
            for child in el)
        return (f'<div data-id="{html.escape(view_id)}" '
                f'style="{";".join(css)}">{children}</div>')

    if tag == "TextView":
        text = texts.get(view_id, _attr(el, "text"))
        size = _dp(_attr(el, "textSize", "14sp"), 14)
        css.append(f"font-size:{_px(size)}")
        css.append("line-height:1.15")
        css.append(f"color:{_color(_attr(el, 'textColor', '#FFFFFF'))}")
        if "bold" in _attr(el, "textStyle"):
            css.append("font-weight:700")
        gravity = _attr(el, "gravity")
        css.append("display:flex")
        css.append("align-items:center"
                   if "center_vertical" in gravity or gravity == "center"
                   else "align-items:flex-start")
        if gravity == "center":
            css.append("justify-content:center")
            css.append("text-align:center")
        if _attr(el, "maxLines") == "1":
            css.append("white-space:nowrap")
            css.append("overflow:hidden")
            css.append("text-overflow:ellipsis")
        # Il testo va in uno span: con flex, ellipsis funziona sullo span.
        inner_css = ("overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
                     if _attr(el, "maxLines") == "1" else "")
        return (f'<div data-id="{html.escape(view_id)}" '
                f'style="{";".join(css)}">'
                f'<span style="{inner_css}">{html.escape(text)}</span></div>')

    if tag == "ImageView":
        size = _dp(_attr(el, "layout_width", "24dp"), 24)
        css.append("display:flex;align-items:center;justify-content:center")
        css.append("flex:none")
        svg = _vector_svg(confirm_root, _attr(el, "src"), size)
        return (f'<div data-id="{html.escape(view_id)}" '
                f'style="{";".join(css)}">{svg}</div>')

    # Vista non supportata: placeholder visibile, così il diff la segnala
    # invece di nasconderla.
    css.append("background:repeating-linear-gradient(45deg,#553,#553 6px,"
               "#335 6px,#335 12px)")
    return (f'<div data-id="{html.escape(view_id)}" '
            f'style="{";".join(css)}">{html.escape(tag)}</div>')


def widget_html(confirm_root: Path, layout_name: str,
                texts: dict[str, str]) -> str:
    """HTML del solo widget (radice a tutto lo stage)."""
    path = confirm_root / "app/src/main/res/layout" / layout_name
    root = ET.parse(path).getroot()
    return _render(root, confirm_root, texts, "vertical")
