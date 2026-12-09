"""Runs the browser tests in headless Edge (or Chrome) and prints the results.

The test page runs in real time and reports its results back to the local
server when it finishes. Usage (from the project root):

    python scripts/run_tests.py

Exit code 0 when everything passes.
"""
import html
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from serve import Handler, make_server  # noqa: E402

Handler.quiet = True
TIMEOUT = 300  # seconds

CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    "msedge", "google-chrome", "chromium", "chromium-browser",
]


def find_browser():
    for c in CANDIDATES:
        path = c if Path(c).exists() else shutil.which(c)
        if path:
            return path
    sys.exit("No Edge or Chrome found for headless testing")


def top_level_counters(browser, port):
    """Opens pages as real top-level pages (unlike the iframe tests, where browsers
    skip icon and manifest fetches) and reads the header's network counter.
    The time budget is generous because the PDF.js pages parse 1.7 MB first."""
    problems = []
    with tempfile.TemporaryDirectory() as profile:
        for path in ["/", "/privacy/", "/tools/pdf/", "/tools/msg/", "/tools/pdf-to-images/", "/tools/qr-reader/"]:
            dom = subprocess.run(
                [browser, "--headless=new", "--disable-gpu", "--no-first-run", f"--user-data-dir={profile}",
                 "--virtual-time-budget=12000", "--dump-dom", f"http://127.0.0.1:{port}{path}"],
                capture_output=True, text=True, encoding="utf-8", timeout=120).stdout
            badge = re.search(r'<a class="privacy-badge[^"]*"[^>]*>(.*?)</a>', dom, re.S)
            shown = re.sub(r"<[^>]+>", "", badge.group(1)) if badge else "no counter"
            status = "ok" if "0 sent · 0 blocked" in shown else "FAIL"
            print(f"{status:<6}top-level network counter on {path}: {shown.strip()}")
            if status == "FAIL":
                problems.append(path)
                # the counter's tooltip lists exactly what was requested
                title = re.search(r'<a class="privacy-badge[^"]*"[^>]*title="([^"]*)"', dom) or \
                    re.search(r'title="([^"]*)"[^>]*class="privacy-badge', dom)
                if title:
                    print("      " + html.unescape(title.group(1)).replace("\n", "\n      "))
    return problems


def header_checks(port):
    """Headers that can't go in a page's <meta> tag: background workers get a policy
    that blocks everything, and only the QR reader may ask for the camera."""
    import urllib.request
    problems = []
    for path, name, expected in [
        ("/assets/js/workers/regex-worker.js", "Content-Security-Policy", "default-src 'none'"),
        ("/tools/qr-reader/", "Permissions-Policy", "camera=(self)"),
        ("/tools/json/", "Permissions-Policy", "camera=()"),
    ]:
        with urllib.request.urlopen(f"http://127.0.0.1:{port}{path}") as response:
            value = response.headers.get(name, "")
        status = "ok" if expected in value else "FAIL"
        print(f"{status:<6}{name} on {path}: {value}")
        if status == "FAIL":
            problems.append(path)
    return problems


def main():
    server = make_server(0)  # any free port
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/tests/index.html"
    browser_path = find_browser()
    with tempfile.TemporaryDirectory() as profile:
        browser = subprocess.Popen(
            [browser_path, "--headless=new", "--disable-gpu", "--no-first-run",
             "--no-default-browser-check", f"--user-data-dir={profile}",
             # a fake camera (a moving test pattern) with no permission prompt, for the QR reader test
             "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", url],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            finished = server.results_ready.wait(TIMEOUT)
        finally:
            browser.terminate()
            browser.wait(30)
    if not finished:
        server.shutdown()
        print(f"No results after {TIMEOUT} s")
        return 1
    verdict, text = server.results
    print(text)
    counter_problems = top_level_counters(browser_path, server.server_port)
    counter_problems += header_checks(server.server_port)
    server.shutdown()
    print(f"\n{verdict}" + (f", and the network counter was not 0 on {', '.join(counter_problems)}" if counter_problems else ""))
    return 0 if verdict.startswith("PASS") and not counter_problems else 1


if __name__ == "__main__":
    sys.exit(main())
