"""Local preview server: http://127.0.0.1:8090/

Serves the project folder with the same kind of security headers the live
site will have. Usage (from the project root):  python scripts/serve.py [port]
"""
import functools
import http.server
import sys
import threading
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parent.parent

# The full policy is in each page's <meta> tag. frame-ancestors can only be sent
# as a header; 'self' lets the test page load tools in iframes.
HEADERS = {
    "Content-Security-Policy": "frame-ancestors 'self'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "Cache-Control": "no-store",
}
# Background workers don't inherit a page's <meta> policy: they get only the
# headers sent with their own script. So worker scripts get a policy that
# blocks everything, including network requests (the live hosting must match).
WORKER_HEADERS = {"Content-Security-Policy": "default-src 'none'"}
# The QR reader is the one page allowed to ask for the camera (the browser still asks the visitor)
CAMERA_PAGES = ("/tools/qr-reader/", "/tools/qr-reader/index.html",
                "/tests/index.html")  # the test page, so the reader can be tested in a frame with a fake camera
CAMERA_HEADERS = {"Permissions-Policy": "camera=(self), microphone=(), geolocation=(), payment=()"}


def headers_for(path):
    """The security headers for one URL path."""
    headers = dict(HEADERS)
    if path.startswith("/assets/js/workers/"):
        headers.update(WORKER_HEADERS)
    if path in CAMERA_PAGES:
        headers.update(CAMERA_HEADERS)
    return headers


class Handler(http.server.SimpleHTTPRequestHandler):
    # Windows can map .js to text/plain in the registry, which browsers refuse
    # to run as a module with nosniff, so set the important types explicitly
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".html": "text/html",
        ".svg": "image/svg+xml", ".json": "application/json", ".txt": "text/plain",
    }

    def do_GET(self):
        # The test page reports its results here when it finishes (see tests/run.js)
        if self.path.startswith("/__results?"):
            query = parse_qs(urlsplit(self.path).query)
            self.server.results = (query.get("verdict", [""])[0], query.get("text", [""])[0])
            self.server.results_ready.set()
            self.send_response(204)
            self.end_headers()
            return
        super().do_GET()

    def end_headers(self):
        for name, value in headers_for(urlsplit(self.path).path).items():
            self.send_header(name, value)
        super().end_headers()

    quiet = "-q" in sys.argv

    def log_message(self, fmt, *args):
        if not self.quiet:
            super().log_message(fmt, *args)


class Server(http.server.ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # A browser closing a connection early (navigating away, or a test
        # finishing) isn't an error worth a traceback
        if isinstance(sys.exc_info()[1], (ConnectionAbortedError, ConnectionResetError, BrokenPipeError)):
            return
        super().handle_error(request, client_address)


def make_server(port=8090):
    handler = functools.partial(Handler, directory=str(ROOT))
    server = Server(("127.0.0.1", port), handler)
    server.results = None
    server.results_ready = threading.Event()
    return server


if __name__ == "__main__":
    ports = [a for a in sys.argv[1:] if a.isdigit()]
    server = make_server(int(ports[0]) if ports else 8090)
    print(f"Serving {ROOT} at http://127.0.0.1:{server.server_port}/  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
