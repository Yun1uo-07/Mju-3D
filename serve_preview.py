"""
Lightweight local preview HTTP server for MJU 3D Campus (v4).
Includes a local caching proxy for free public Esri World Imagery WGS-84 satellite tiles
(/sat-tile/{z}/{y}/{x}.jpg -> output/sat_cache/) so WebGL has zero CORS issues and loads
instantaneously offline after the first fetch.

Run: python serve_preview.py
Then open http://127.0.0.1:8765/preview/ in your browser.
"""

from __future__ import annotations

import argparse
import functools
import http.server
import os
import re
import urllib.request
import webbrowser

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
SAT_CACHE_DIR = os.path.join(ROOT_DIR, "output", "sat_cache")
PORT = 8765

SAT_RE = re.compile(r"^/sat-tile/(\d+)/(\d+)/(\d+)\.jpg$")
ESRI_URL = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"


class CampusHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        m = SAT_RE.match(self.path.split("?")[0])
        if m:
            z, y, x = m.groups()
            os.makedirs(SAT_CACHE_DIR, exist_ok=True)
            cache_file = os.path.join(SAT_CACHE_DIR, f"{z}_{y}_{x}.jpg")
            data = None
            if os.path.exists(cache_file):
                with open(cache_file, "rb") as f:
                    data = f.read()
            else:
                try:
                    req = urllib.request.Request(
                        ESRI_URL.format(z=z, y=y, x=x),
                        headers={"User-Agent": "Mozilla/5.0 MJU-Campus-3D-Preview"},
                    )
                    with urllib.request.urlopen(req, timeout=8) as resp:
                        data = resp.read()
                    if data and len(data) > 512:
                        with open(cache_file, "wb") as f:
                            f.write(data)
                except Exception:
                    data = None

            if data:
                self.send_response(200)
                self.send_header("Content-Type", "image/jpeg")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                self.wfile.write(data)
            else:
                self.send_error(502, "Satellite tile unavailable")
            return
        super().do_GET()

    def end_headers(self):
        if not self.path.startswith("/sat-tile/"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--no-open", action="store_true")
    args = parser.parse_args()

    handler = functools.partial(CampusHandler, directory=ROOT_DIR)
    http.server.ThreadingHTTPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as httpd:
        url = f"http://127.0.0.1:{args.port}/preview/"
        print(f"Serving MJU 3D Campus Preview at {url}", flush=True)
        print("Press Ctrl+C to stop.", flush=True)
        if not args.no_open:
            try:
                webbrowser.open(url)
            except Exception:
                pass
        httpd.serve_forever()


if __name__ == "__main__":
    main()
