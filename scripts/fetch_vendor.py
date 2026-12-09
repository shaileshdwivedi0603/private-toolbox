"""Download the third-party libraries into assets/vendor/.

Each package is pinned to an exact version and checked against the sha512
integrity value published by the npm registry before anything is used.
Only the one file the site needs (plus its license) is copied out.

Usage (from the project root):  python scripts/fetch_vendor.py
"""
import base64
import hashlib
import io
import json
import sys
import tarfile
import urllib.request
from pathlib import Path

# package, version, files inside the package -> names to save them as
PACKAGES = [
    ("pdf-lib", "1.17.1", {"dist/pdf-lib.min.js": "pdf-lib.min.js"}),
    ("js-yaml", "4.1.0", {"dist/js-yaml.min.js": "js-yaml.min.js"}),
    ("qrcode-generator", "1.4.4", {"qrcode.js": "qrcode.js"}),
    ("jsqr", "1.4.0", {"dist/jsQR.js": "jsQR.js"}),
    # PDF.js: the library and its engine, both loaded into the page itself (no worker)
    ("pdfjs-dist", "6.5.438", {"build/pdf.min.mjs": "pdf.min.mjs", "build/pdf.worker.min.mjs": "pdf.worker.min.mjs"}),
]

VENDOR = Path(__file__).resolve().parent.parent / "assets" / "vendor"


def fetch(name, version, files):
    meta = json.load(urllib.request.urlopen(f"https://registry.npmjs.org/{name}/{version}"))
    algo, expected = meta["dist"]["integrity"].split("-", 1)
    if algo != "sha512":
        sys.exit(f"{name}: unexpected integrity algorithm {algo}")
    data = urllib.request.urlopen(meta["dist"]["tarball"]).read()
    if base64.b64encode(hashlib.sha512(data).digest()).decode() != expected:
        sys.exit(f"{name}: integrity check FAILED, nothing written")

    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
        # read the exact members needed; nothing is extracted to disk by its archive path
        for member, save_as in files.items():
            (VENDOR / save_as).write_bytes(tar.extractfile(f"package/{member}").read())
        licenses = [m for m in tar.getmembers() if m.name.lower().startswith("package/license")]
        if licenses:
            (VENDOR / f"{name}.LICENSE.txt").write_bytes(tar.extractfile(licenses[0]).read())
        else:
            # qrcode-generator states its MIT license in the header of qrcode.js
            (VENDOR / f"{name}.LICENSE.txt").write_text(
                f"{name} {version} is licensed under the {meta.get('license')} license.\n"
                f"The license notice is in the header of {', '.join(files.values())}.\n")
    print(f"{name}@{version}: integrity OK -> assets/vendor/{', '.join(files.values())} ({meta.get('license')})")


if __name__ == "__main__":
    VENDOR.mkdir(parents=True, exist_ok=True)
    for package in PACKAGES:
        fetch(*package)
