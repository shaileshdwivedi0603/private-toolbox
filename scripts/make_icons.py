"""Draws the app icons (needs Pillow: pip install pillow) and embeds them.

Writes assets/icons/*.png, then embeds the icons as data: URLs in
manifest.webmanifest and in every page's <link rel="icon">, so the browser
never has to make a request for an icon after a page loads (which keeps the
live network counter at exactly 0).

Usage (from the project root):  python scripts/make_icons.py [LETTERS]
LETTERS defaults to "OT" (The Offgrid Toolbox); change it if the site is renamed.
"""
import base64
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "icons"
ACCENT = (31, 111, 235)
FONTS = ["C:/Windows/Fonts/segoeuib.ttf", "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]


def font(size):
    for path in FONTS:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default(size)


def draw(size, letters, maskable):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if maskable:
        # maskable icons are cropped to a circle or squircle: fill edge to edge,
        # keep the letters inside the central 80% "safe zone"
        d.rectangle([0, 0, size, size], fill=ACCENT)
        text_size = int(size * 0.34)
    else:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), fill=ACCENT)
        text_size = int(size * 0.46)
    f = font(text_size)
    box = d.textbbox((0, 0), letters, font=f)
    x = (size - (box[2] - box[0])) / 2 - box[0]
    y = (size - (box[3] - box[1])) / 2 - box[1]
    d.text((x, y), letters, font=f, fill="white")
    return img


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
    letters = sys.argv[1] if len(sys.argv) > 1 else "OT"
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, maskable in [("icon-192.png", 192, False), ("icon-512.png", 512, False),
                                 ("icon-maskable-512.png", 512, True), ("favicon-32.png", 32, False)]:
        draw(size, letters, maskable).save(OUT / name, optimize=True)
        print(f"assets/icons/{name}")
    embed()
    print("embedded in manifest.webmanifest and every page")
