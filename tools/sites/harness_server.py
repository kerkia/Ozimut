# The builder harness's server (tools/sites/builder-harness.html): the working copy as it is, /assets/ mapped to site/assets/
# (the address the public sites' kit uses). py tools/sites/harness_server.py [port]
import http.server, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=ROOT, **k)
    def translate_path(self, path):
        if path.startswith("/assets/"): path = "/site" + path
        return super().translate_path(path)
    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}
http.server.ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8911), H).serve_forever()
