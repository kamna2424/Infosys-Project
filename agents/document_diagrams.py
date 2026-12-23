"""Draw compact conceptual diagrams for academic document exports."""

from io import BytesIO
from math import atan2, cos, sin, pi
from pathlib import Path
from textwrap import wrap

from PIL import Image, ImageDraw, ImageFont


def diagram_image(diagram):
    """Return a PNG buffer for a generated diagram, or None for an empty one."""
    nodes = list(dict.fromkeys(str(n)[:70] for n in diagram.get("nodes", [])[:8] if n))
    if not nodes:
        return None
    rows = (len(nodes) + 1) // 2
    image = Image.new("RGB", (900, rows * 140 + 36), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default()
    for candidate in ("C:/Windows/Fonts/times.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf"):
        if Path(candidate).exists():
            font = ImageFont.truetype(candidate, 24)
            break
    positions = {name: (35 + (i % 2) * 455, 25 + (i // 2) * 140)
                 for i, name in enumerate(nodes)}
    width, height = 375, 90
    for edge in diagram.get("edges", [])[:16]:
        source, target = edge.get("source"), edge.get("target")
        if source not in positions or target not in positions or source == target:
            continue
        x, y = positions[source]
        tx, ty = positions[target]
        x, y, tx, ty = x + width / 2, y + height / 2, tx + width / 2, ty + height / 2
        angle = atan2(ty - y, tx - x)
        dx, dy = cos(angle), sin(angle)
        distance = min(width / 2 / abs(dx) if abs(dx) > .001 else 1e6,
                       height / 2 / abs(dy) if abs(dy) > .001 else 1e6)
        start = (x + dx * distance, y + dy * distance)
        end = (tx - dx * distance, ty - dy * distance)
        draw.line([start, end], fill="#64748b", width=4)
        points = [end] + [(end[0] - 15 * cos(angle + a), end[1] - 15 * sin(angle + a))
                          for a in (-pi / 6, pi / 6)]
        draw.polygon(points, fill="#64748b")
    for name, (x, y) in positions.items():
        box = (x, y, x + width, y + height)
        kind = name.casefold()
        if diagram.get("kind") == "data_flow" and kind.startswith("process:"):
            draw.ellipse(box, fill="#eef4fb", outline="#315780", width=3)
        elif diagram.get("kind") == "data_flow" and kind.startswith("store:"):
            draw.rectangle(box, fill="#eef4fb")
            draw.line((x, y, x + width, y), fill="#315780", width=3)
            draw.line((x, y + height, x + width, y + height), fill="#315780", width=3)
        else:
            draw.rounded_rectangle(box, radius=4 if kind.startswith("entity:") else 14,
                                   fill="#eef4fb", outline="#315780", width=3)
        lines = "\n".join(wrap(name, width=28)[:3])
        draw.multiline_text((x + width / 2, y + height / 2), lines, font=font,
                            fill="#182338", anchor="mm", align="center", spacing=3)
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    buffer.seek(0)
    return buffer


def diagram_connections(diagram):
    nodes = set(diagram.get("nodes", [])[:8])
    return [str(e["source"]) + " → " + str(e["target"]) +
            (" (" + str(e["label"]) + ")" if e.get("label") else "")
            for e in diagram.get("edges", [])[:16]
            if e.get("source") in nodes and e.get("target") in nodes]
