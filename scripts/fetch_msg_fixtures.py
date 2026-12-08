"""Downloads sample Outlook .msg files for the MSG → PDF tests into
tests/fixtures/msg.js (as base64, because the test page itself can't fetch:
its policy blocks network requests too).

The samples are the msgreader project's own test files (Apache-2.0),
pinned to one commit so the tests always see the same bytes.

Usage (from the project root):  python scripts/fetch_msg_fixtures.py
"""
import base64
import json
import urllib.parse
import urllib.request
from pathlib import Path

REPO = "HiraokaHyperTools/msgreader"
FILES = ["Simple.msg", "Hello +CJK.msg", "nonUnicodeMail.msg", "nonUnicodeCP932.msg",
         "attachAndInline.msg", "htmlLink.msg", "test1.msg", "msgInMsg.msg"]
OUT = Path(__file__).resolve().parent.parent / "tests" / "fixtures" / "msg.js"


def main():
    request = urllib.request.Request(f"https://api.github.com/repos/{REPO}/commits/HEAD", headers={"User-Agent": "fixtures"})
    commit = json.load(urllib.request.urlopen(request))["sha"]
    lines = [f"// Sample Outlook .msg files from https://github.com/{REPO} (Apache-2.0),",
             f"// commit {commit}. Written by scripts/fetch_msg_fixtures.py.",
             "export const MSG_FIXTURES = {"]
    for name in FILES:
        url = f"https://raw.githubusercontent.com/{REPO}/{commit}/test/{urllib.parse.quote(name)}"
        data = urllib.request.urlopen(url).read()
        lines.append(f"  {json.dumps(name)}: {json.dumps(base64.b64encode(data).decode())},")
        print(f"{name}: {len(data):,} bytes")
    lines.append("};")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print(f"tests/fixtures/msg.js from commit {commit[:12]}")


if __name__ == "__main__":
    main()
