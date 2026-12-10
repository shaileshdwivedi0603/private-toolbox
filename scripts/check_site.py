"""Static checks on every page, run without a browser.

- every page has exactly the site's Content-Security-Policy
- no inline scripts, inline event handlers or style attributes (the policy would block them)
- every script, stylesheet and link points inside the site (no CDNs or trackers)
- every tool in the registry has a page and a script, and vice versa

Usage (from the project root):  python scripts/check_site.py
"""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; "
       "font-src 'self'; worker-src 'self' blob:; manifest-src 'self'; connect-src 'none'; form-action 'none'; "
       "base-uri 'none'")
# The one deliberate exception: the MSG → PDF page shows HTML emails, which lay
# themselves out with inline styles. Only style-src changes; scripts, network
# and everything else stay exactly as strict.
PAGE_CSP = {
    "tools/msg/index.html": CSP.replace("style-src 'self';", "style-src 'self' 'unsafe-inline';"),
}
# the only outside addresses a page may link to (not load from)
ALLOWED_EXTERNAL_LINKS = ("https://d3grzrpp7aqb1x.cloudfront.net", "https://github.com/shaileshdwivedi0603/private-toolbox")


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.csp, self.title, self.problems, self.refs = None, False, [], []
        self._in_script = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and a.get("http-equiv") == "Content-Security-Policy":
            self.csp = a.get("content")
        if tag == "title":
            self.title = True
        if tag == "script":
            if "src" not in a:
                self.problems.append("inline <script>")
            self._in_script = True
        if "style" in a:
            self.problems.append(f"style attribute on <{tag}>")
        for name in a:
            if name.startswith("on"):
                self.problems.append(f"inline handler {name} on <{tag}>")
        for name in ("src", "href"):
            if a.get(name):
                self.refs.append((tag, a[name]))


def main():
    problems = []
    pages = [p for p in ROOT.rglob("*.html") if "tests" not in p.parts and ".git" not in p.parts]
    for path in pages:
        rel = path.relative_to(ROOT).as_posix()
        page = Page()
        page.feed(path.read_text(encoding="utf-8"))
        if rel.startswith("tests/"):
            continue
        if page.csp != PAGE_CSP.get(rel, CSP):
            problems.append(f"{rel}: CSP differs from the site policy")
        if not page.title:
            problems.append(f"{rel}: no <title>")
        problems += [f"{rel}: {p}" for p in page.problems]
        for tag, ref in page.refs:
            if re.match(r"^(https?:)?//", ref):
                if tag == "a" and ref.startswith(ALLOWED_EXTERNAL_LINKS):
                    continue
                problems.append(f"{rel}: external reference {ref}")
            elif not ref.startswith(("#", "mailto:", "data:")):
                ref_path = ref.split("#")[0]
                # "/x" means the site root (used by 404.html, which is shown at any address)
                base = ROOT if ref_path.startswith("/") else path.parent
                target = (base / ref_path.lstrip("/")).resolve()
                if target.is_dir():
                    target = target / "index.html"
                if not target.exists():
                    problems.append(f"{rel}: broken link {ref}")

    registry = (ROOT / "assets/js/registry.js").read_text(encoding="utf-8")
    slugs = set(re.findall(r'slug: "([a-z0-9-]+)"', registry))
    pages_on_disk = {p.parent.name for p in ROOT.glob("tools/*/index.html")}
    scripts_on_disk = {p.stem for p in ROOT.glob("assets/js/tools/*.js")}
    for slug in sorted(slugs - pages_on_disk):
        problems.append(f"registry: tools/{slug}/index.html is missing")
    for slug in sorted(slugs - scripts_on_disk):
        problems.append(f"registry: assets/js/tools/{slug}.js is missing")
    for slug in sorted(pages_on_disk - slugs):
        problems.append(f"tools/{slug}/ is not in the registry")

    # Scripts are checked too: no network APIs anywhere in our own code
    for js in ROOT.glob("assets/js/**/*.js"):
        text = js.read_text(encoding="utf-8")
        for api in ("fetch(", "XMLHttpRequest", "WebSocket", "sendBeacon", "EventSource", "innerHTML", "eval("):
            if api in text:
                problems.append(f"{js.relative_to(ROOT).as_posix()}: uses {api}")

    # The offline copy must list every current file, with a version that changes when they do
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import update_sw
    if not update_sw.is_current():
        problems.append("sw.js: offline file list or version is out of date (run python scripts/update_sw.py)")

    # Every tool has user help, and the pages carry its current text
    import update_help
    if not update_help.is_current():
        problems.append("help: a page's How to use section or the Help page's tool list is out of date (run python scripts/update_help.py)")

    if problems:
        print("\n".join(problems))
        print(f"\n{len(problems)} problem(s)")
        return 1
    print(f"OK: {len(pages)} pages, {len(slugs)} tools, policy and references all correct")
    return 0


if __name__ == "__main__":
    sys.exit(main())
