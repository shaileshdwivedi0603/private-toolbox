"""Builds assets/vendor/msgreader.js: the Outlook .msg reader for the MSG → PDF tool.

@kenjiuno/msgreader ships as separate CommonJS modules, and the site's policy
doesn't allow loading code at run time (no eval). So this script downloads the
pinned packages, checks them against the npm registry's sha512 integrity
values, and wraps every module into one static file with a tiny require().

iconv-lite (a large dependency) is replaced by the browser's TextDecoder. The
library only uses it to decode older character sets when given an encoding;
the page passes standard encoding labels, which TextDecoder understands.

Usage (from the project root):  python scripts/bundle_msgreader.py
"""
import base64
import hashlib
import io
import json
import re
import sys
import tarfile
import urllib.request
from pathlib import Path

VENDOR = Path(__file__).resolve().parent.parent / "assets" / "vendor"
PACKAGES = [("@kenjiuno/msgreader", "1.29.0", "msgreader"), ("@kenjiuno/decompressrtf", "0.1.4", "decompressrtf")]


def download(name, version):
    meta = json.load(urllib.request.urlopen(f"https://registry.npmjs.org/{name.replace('/', '%2F')}/{version}"))
    algo, expected = meta["dist"]["integrity"].split("-", 1)
    data = urllib.request.urlopen(meta["dist"]["tarball"]).read()
    if algo != "sha512" or base64.b64encode(hashlib.sha512(data).digest()).decode() != expected:
        sys.exit(f"{name}: integrity check FAILED, nothing written")
    return meta, tarfile.open(fileobj=io.BytesIO(data), mode="r:gz")


def main():
    modules, notices = {}, []
    for name, version, prefix in PACKAGES:
        meta, tar = download(name, version)
        for member in tar.getmembers():
            if member.isfile() and re.fullmatch(r"package/lib/\w+\.js", member.name):
                key = f"{prefix}/{Path(member.name).stem}"
                modules[key] = tar.extractfile(member).read().decode("utf-8")
            if member.name == "package/LICENSE":
                (VENDOR / f"{prefix}.LICENSE.txt").write_bytes(tar.extractfile(member).read())
        notices.append(f"{name} {version} ({meta.get('license')})")
        print(f"{name}@{version}: integrity OK ({meta.get('license')})")

    parts = [
        f"/* Bundled by scripts/bundle_msgreader.py from {', '.join(notices)}.",
        " * Licenses: assets/vendor/msgreader.LICENSE.txt, assets/vendor/decompressrtf.LICENSE.txt.",
        " * iconv-lite is replaced by TextDecoder (decoding only). */",
        "(function () {",
        "  var iconv = {",
        "    decode: function (bytes, label) { return new TextDecoder(label).decode(bytes); },",
        "    encode: function () { throw new Error('Encoding to legacy character sets is not supported here'); }",
        "  };",
        "  var definitions = {",
    ]
    for key, source in sorted(modules.items()):
        parts.append(f"    {json.dumps(key)}: function (module, exports, require) {{\n{source}\n    }},")
    parts += [
        "  };",
        "  var cache = {};",
        "  function load(key) {",
        "    if (cache[key]) return cache[key].exports;",
        "    if (!definitions[key]) throw new Error('Missing module ' + key);",
        "    var module = cache[key] = { exports: {} };",
        "    definitions[key](module, module.exports, function (name) {",
        "      if (name === 'iconv-lite') return iconv;",
        "      return load(key.split('/')[0] + '/' + name.replace(/^\\.\\//, '').replace(/\\.js$/, ''));",
        "    });",
        "    return module.exports;",
        "  }",
        "  window.MsgReader = load('msgreader/index').default;",
        "  window.decompressRTF = load('decompressrtf/index').decompressRTF;",
        "})();",
        "",
    ]
    out = VENDOR / "msgreader.js"
    out.write_text("\n".join(parts), encoding="utf-8", newline="\n")
    print(f"assets/vendor/msgreader.js: {len(modules)} modules, {out.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
