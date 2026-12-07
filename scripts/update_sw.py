"""Writes the list of files the service worker saves for offline use (sw.js),
and a version derived from their contents, so returning visitors get updates.

Run after changing any page or asset (check_site.py reminds you):
    python scripts/update_sw.py
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SW = ROOT / "sw.js"
BLOCK = re.compile(r"// <precache>\n.*?// </precache>", re.S)


def precache_files():
    """The URLs to save, relative to the site root, and the files they come from."""
    entries = [("./", ROOT / "index.html"), ("manifest.webmanifest", ROOT / "manifest.webmanifest")]
    for page in sorted(ROOT.glob("*/index.html")) + sorted(ROOT.glob("tools/*/index.html")):
        if page.parent.name in ("tests",):
            continue
        rel = page.parent.relative_to(ROOT).as_posix()
        entries.append((f"{rel}/", page))
    for asset in sorted((ROOT / "assets").rglob("*")):
        if asset.is_file():
            entries.append((asset.relative_to(ROOT).as_posix(), asset))
    return entries


def render():
    entries = precache_files()
    digest = hashlib.sha256()
    for url, path in entries:
        digest.update(url.encode())
        digest.update(path.read_bytes())
    files = ",\n".join(f'  "{url}"' for url, _ in entries)
    return f'// <precache>\nconst VERSION = "{digest.hexdigest()[:12]}";\nconst FILES = [\n{files},\n];\n// </precache>'


def is_current():
    return BLOCK.search(SW.read_text(encoding="utf-8")).group(0) == render()


if __name__ == "__main__":
    block = render()
    SW.write_text(BLOCK.sub(lambda _: block, SW.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
    version = re.search(r'VERSION = "(\w+)"', block).group(1)
    print(f"sw.js: {len(precache_files())} files, version {version}")
    sys.exit(0)
