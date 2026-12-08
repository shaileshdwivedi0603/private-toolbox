"""Draws the app icons (needs Pillow: pip install pillow) and embeds them.

The mark is "Off the grid": a 3×3 grid of squares with one stepping out of it
(the same shapes as assets/js/logo.js and assets/icons/logo.svg). Writes
assets/icons/*.png, then embeds the icons as data: URLs in manifest.webmanifest
and in every page's <link rel="icon">, so the browser never has to make a
request for an icon after a page loads (which keeps the live network counter
at exactly 0).

Usage (from the project root):  python scripts/make_icons.py
"""
import base64
import json
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"
ACCENT = (31, 111, 235, 255)
WHITE = (255, 255, 255, 255)
SUPERSAMPLE = 8  # draw large, then scale down for smooth edges

# In the mark's own coordinates (viewBox 0 -8 76 80): squares are 14 wide, corner radius 3
CELLS = [(8, 8), (26, 8), (8, 26), (26, 26), (44, 26), (8, 44), (26, 44), (44, 44)]
ESCAPED = (55, -5)          # the square that steps out of the grid...
ESCAPED_TURN = (62, 2, 20)  # ...turned 20° clockwise around its centre
VIEW_X, VIEW_Y, VIEW_W, VIEW_H = 0, -8, 76, 80


def draw(size, maskable):
    big = size * SUPERSAMPLE
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        # maskable icons get cropped to a circle or squircle: fill edge to edge and
        # keep the mark inside the central "safe zone"
        d.rectangle([0, 0, big, big], fill=ACCENT)
        inner = big * 0.56
    else:
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * 0.22), fill=ACCENT)
        inner = big * 0.68
    scale = inner / VIEW_H
    ox = (big - VIEW_W * scale) / 2 - VIEW_X * scale
    oy = (big - VIEW_H * scale) / 2 - VIEW_Y * scale

    def square(layer, x, y):
        ImageDraw.Draw(layer).rounded_rectangle(
            [ox + x * scale, oy + y * scale, ox + (x + 14) * scale, oy + (y + 14) * scale],
            radius=3 * scale, fill=WHITE)

    for x, y in CELLS:
        square(img, x, y)
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    square(layer, *ESCAPED)
    cx, cy, degrees = ESCAPED_TURN
    # PIL turns anticlockwise for a positive angle; SVG's rotate(20) is clockwise
    layer = layer.rotate(-degrees, resample=Image.BICUBIC, center=(ox + cx * scale, oy + cy * scale))
    img = Image.alpha_composite(img, layer)
    return img.resize((size, size), Image.LANCZOS)


def data_url(name):
    return "data:image/png;base64," + base64.b64encode((OUT / name).read_bytes()).decode()


def embed():
    manifest_path = ROOT / "manifest.webmanifest"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["icons"] = [
        {"src": data_url("icon-192.png"), "sizes": "192x192", "type": "image/png"},
        {"src": data_url("icon-512.png"), "sizes": "512x512", "type": "image/png"},
        {"src": data_url("icon-maskable-512.png"), "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ]
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8", newline="\n")
    favicon = f'<link rel="icon" href="{data_url("favicon-32.png")}" type="image/png" sizes="32x32">'
    for page in [p for p in ROOT.rglob("index.html") if not {"tests", ".git"} & set(p.parts)]:
        text = page.read_text(encoding="utf-8")
        page.write_text(re.sub(r'<link rel="icon" [^>]*>', lambda _: favicon, text), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, maskable in [("icon-192.png", 192, False), ("icon-512.png", 512, False),
                                 ("icon-maskable-512.png", 512, True), ("favicon-32.png", 32, False)]:
        draw(size, maskable).save(OUT / name, optimize=True)
        print(f"assets/icons/{name}")
    embed()
    print("embedded in manifest.webmanifest and every page")
