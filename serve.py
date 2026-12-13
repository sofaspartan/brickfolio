#!/usr/bin/env python3
"""Local static server with a Brickset API proxy (avoids browser CORS)."""

from __future__ import annotations

import json
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen

BRICKSET_BASE = "https://brickset.com/api/v3.asmx"
ALLOWED = frozenset({"getSets", "getAdditionalImages"})
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/brickset/"):
            self.proxy_brickset(parsed)
            return
        return SimpleHTTPRequestHandler.do_GET(self)

    def proxy_brickset(self, parsed):
        method = parsed.path[len("/api/brickset/") :].strip("/")
        if method not in ALLOWED:
            self.send_error(404, "Unknown Brickset method")
            return
        # getSets requires userHash in the ASMX signature; omit => HTTP 500.
        from urllib.parse import parse_qsl, urlencode

        q = dict(parse_qsl(parsed.query, keep_blank_values=True))
        if method == "getSets" and "userHash" not in q:
            q["userHash"] = ""
        query = urlencode(q)
        url = f"{BRICKSET_BASE}/{method}"
        if query:
            url = f"{url}?{query}"
        try:
            req = Request(
                url,
                headers={
                    "User-Agent": "lego-collection-site/1.0",
                    "Accept": "application/json",
                },
            )
            with urlopen(req, timeout=30) as resp:
                body = resp.read()
                status = getattr(resp, "status", 200) or 200
                content_type = resp.headers.get("Content-Type", "application/json")
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except HTTPError as e:
            body = e.read() if e.fp else b""
            if not body:
                body = json.dumps({"status": "error", "message": str(e)}).encode()
            self.send_response(e.code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except URLError as e:
            body = json.dumps({"status": "error", "message": str(e.reason)}).encode()
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"Serving on http://127.0.0.1:{PORT} (Brickset proxy at /api/brickset/)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
