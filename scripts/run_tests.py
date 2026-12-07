"""Runs the browser tests in headless Edge (or Chrome) and prints the results.

The test page runs in real time and reports its results back to the local
server when it finishes. Usage (from the project root):

    python scripts/run_tests.py

Exit code 0 when everything passes.
"""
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


def main():
    server = make_server(0)  # any free port
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/tests/index.html"
    with tempfile.TemporaryDirectory() as profile:
        browser = subprocess.Popen(
            [find_browser(), "--headless=new", "--disable-gpu", "--no-first-run",
             "--no-default-browser-check", f"--user-data-dir={profile}", url],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            finished = server.results_ready.wait(TIMEOUT)
        finally:
            browser.terminate()
            browser.wait(30)
    server.shutdown()
    if not finished:
        print(f"No results after {TIMEOUT} s")
        return 1
    verdict, text = server.results
    print(text)
    print(f"\n{verdict}")
    return 0 if verdict.startswith("PASS") else 1


if __name__ == "__main__":
    sys.exit(main())
