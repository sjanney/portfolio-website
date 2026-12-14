"""Local dev server: like `python3 -m http.server`, but tells the browser not to
cache, so a normal refresh always shows the latest HTML, CSS, JS and images."""
import http.server
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    http.server.ThreadingHTTPServer(("", port), NoCacheHandler).serve_forever()
