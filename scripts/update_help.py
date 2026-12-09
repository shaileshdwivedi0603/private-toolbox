"""Copies the user help (docs/help/<slug>.md) into each tool page as plain HTML,
and the list of tools into the Help page. The help is written into the HTML
itself, not drawn by JavaScript, so it shows with JavaScript off and search
engines read it.

Run after changing any help file or adding a tool (check_site.py reminds you):
    python scripts/update_help.py

Help file format (a small Markdown subset):
    ## Steps            numbered list items: "1. …"
    ## Example          text, plus code blocks; a block whose info string is
                        "try #input then #format" gets a "Try it" button that
                        fills #input and clicks #format. Several targets:
                        "try #left,#right then #compare", parts separated by
                        a line "~~~".
    ## Good to know     "- " bullet items
    ## Questions        "### Question?" followed by its answer
Inline: `code`, **bold**, [text](tool:slug) for another tool, [text](help) for the Help page.
"""
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HELP = ROOT / "docs" / "help"
START, END = "<!-- help -->", "<!-- /help -->"
LIST_START, LIST_END = "<!-- tool-list -->", "<!-- /tool-list -->"


def registry():
    """[(slug, category, icon, name)] in registry order, and [(key, label)] categories."""
    text = (ROOT / "assets/js/registry.js").read_text(encoding="utf-8")
    tools = re.findall(r'\{ slug: "([^"]+)", category: "([^"]+)", icon: "([^"]+)", name: "([^"]+)"', text)
    categories = re.findall(r'\["(\w+)", "([^"]+)"\]', text.split("export const CATEGORIES")[1].split("];")[0])
    return tools, categories


def inline(text, prefix):
    """Escapes text and applies `code`, **bold** and links. prefix leads from the page to the site root."""
    out, pos = [], 0
    for m in re.finditer(r"`([^`]+)`|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)", text):
        out.append(html.escape(text[pos:m.start()], quote=False))
        if m.group(1) is not None:
            out.append(f"<code>{html.escape(m.group(1), quote=False)}</code>")
        elif m.group(2) is not None:
            out.append(f"<strong>{inline(m.group(2), prefix)}</strong>")
        else:
            label, target = m.group(3), m.group(4)
            if target.startswith("tool:"):
                href = f"{prefix}tools/{target[5:]}/"
            elif target == "help":
                href = f"{prefix}help/"
            elif target.startswith("#"):
                href = target
            else:
                sys.exit(f"Unsupported link target {target!r} (use tool:slug, help or #anchor)")
            out.append(f'<a href="{href}">{inline(label, prefix)}</a>')
        pos = m.end()
    out.append(html.escape(text[pos:], quote=False))
    return "".join(out)


def sections(md):
    """{"Steps": [lines], …} from the ## headings."""
    found, current, in_code = {}, None, False
    for line in md.splitlines():
        if line.startswith("```"):
            in_code = not in_code
        m = None if in_code else re.match(r"^## (.+)$", line)
        if m:
            current = m.group(1).strip()
            found[current] = []
        elif current:
            found[current].append(line)
    return found


def paragraphs(lines, prefix):
    """Text lines and fenced code blocks (with optional Try it buttons) -> HTML."""
    out, para, i = [], [], 0
    def flush():
        if para:
            out.append(f"<p>{inline(' '.join(para), prefix)}</p>")
            para.clear()
    while i < len(lines):
        line = lines[i]
        fence = re.match(r"^```(.*)$", line)
        if fence:
            flush()
            info = fence.group(1).strip()
            body = []
            i += 1
            while i < len(lines) and not lines[i].startswith("```"):
                body.append(lines[i])
                i += 1
            parts = "\n".join(body).split("\n~~~\n")
            for part in parts:
                out.append(f'<pre class="help-code"><code>{html.escape(part)}</code></pre>')
            m = re.match(r"^try (\S+)(?: then (\S+))?$", info)
            if m:
                targets = m.group(1).split(",")
                if len(targets) != len(parts):
                    sys.exit(f"'{info}' names {len(targets)} targets but the block has {len(parts)} parts")
                attrs = "".join(f' data-try-{n}="{html.escape(v)}"' for n, v in [
                    ("target", "|".join(targets)), ("value", "\n~~~\n".join(parts)),
                    ("then", m.group(2) or "")] if v)
                out.append(f'<p><button type="button" class="try-it"{attrs}>▶ Try it</button></p>')
        elif not line.strip():
            flush()
        else:
            para.append(line.strip())
        i += 1
    flush()
    return "\n".join(out)


def render(slug, md, prefix="../../"):
    s = sections(md)
    missing = [k for k in ("Steps", "Good to know") if k not in s]
    if missing:
        sys.exit(f"docs/help/{slug}.md: missing ## {', ## '.join(missing)}")
    parts = ['<section class="help" id="how-to-use" aria-labelledby="how-to-use-title">',
             '  <h2 id="how-to-use-title">How to use</h2>']
    steps = [re.sub(r"^\d+\.\s+", "", l.strip()) for l in s["Steps"] if re.match(r"^\s*\d+\.\s", l)]
    parts.append('  <ol class="help-steps">' + "".join(f"<li>{inline(x, prefix)}</li>" for x in steps) + "</ol>")
    if "Example" in s:
        parts.append("  <h3>Example</h3>")
        parts.append(paragraphs(s["Example"], prefix))
    tips = [l.strip()[2:] for l in s["Good to know"] if l.strip().startswith("- ")]
    parts.append("  <h3>Good to know</h3>")
    parts.append("  <ul>" + "".join(f"<li>{inline(x, prefix)}</li>" for x in tips) + "</ul>")
    if "Questions" in s:
        parts.append("  <h3>Questions</h3>")
        q, answer = None, []
        def emit():
            if q:
                parts.append(f'  <details><summary>{inline(q, prefix)}</summary>{paragraphs(answer, prefix)}</details>')
        for line in s["Questions"]:
            m = re.match(r"^### (.+)$", line)
            if m:
                emit()
                q, answer = m.group(1).strip(), []
            else:
                answer.append(line)
        emit()
    parts.append("</section>")
    return "\n".join(parts)


def tool_list(prefix="../"):
    tools, categories = registry()
    out = []
    for key, label in categories:
        items = [t for t in tools if t[1] == key]
        out.append(f'<h3>{html.escape(label)}</h3>\n<ul class="help-tools">')
        out += [f'  <li><a href="{prefix}tools/{slug}/#how-to-use">{icon} {html.escape(name)}</a></li>' for slug, _, icon, name in items]
        out.append("</ul>")
    return "\n".join(out)


def replace_between(text, start, end, block, anchor=None):
    if start in text:
        return re.sub(re.escape(start) + r".*?" + re.escape(end), lambda _: f"{start}\n{block}\n{end}", text, flags=re.S)
    if anchor is None or anchor not in text:
        sys.exit(f"no place to put the block ({start})")
    return text.replace(anchor, f"{start}\n{block}\n{end}\n{anchor}", 1)


def build():
    """{path: new text} for every page whose help or tool list is generated."""
    tools, _ = registry()
    pages = {}
    for slug, *_ in tools:
        source = HELP / f"{slug}.md"
        if not source.exists():
            sys.exit(f"docs/help/{slug}.md is missing")
        page = ROOT / "tools" / slug / "index.html"
        pages[page] = replace_between(page.read_text(encoding="utf-8"), START, END, render(slug, source.read_text(encoding="utf-8")), "</main>")
    help_page = ROOT / "help" / "index.html"
    pages[help_page] = replace_between(help_page.read_text(encoding="utf-8"), LIST_START, LIST_END, tool_list())
    return pages


def is_current():
    return all(path.read_text(encoding="utf-8") == text for path, text in build().items())


if __name__ == "__main__":
    pages = build()
    changed = [p for p, t in pages.items() if p.read_text(encoding="utf-8") != t]
    for path in changed:
        path.write_text(pages[path], encoding="utf-8", newline="\n")
    print(f"help: {len(pages) - 1} tool pages and the Help page checked, {len(changed)} updated")
