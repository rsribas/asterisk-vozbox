#!/usr/bin/env python3
"""
Servidor estático com fallback SPA (History Mode do Vue Router).
Uso (a partir de frontend/):

  npm run build
  npm run serve:dist

Ou:

  python3 scripts/spa-server.py --root dist --port 8000
"""

from __future__ import annotations

import argparse
import mimetypes
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse


class SpaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, directory: str | None = None, **kwargs):
        super().__init__(*args, directory=directory, **kwargs)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        request_path = unquote(parsed.path)
        local_path = self.translate_path(request_path)

        # Arquivo/pasta existente → serve normalmente
        if os.path.exists(local_path) and not (
            os.path.isdir(local_path) and not self._has_index(local_path)
        ):
            return super().do_GET()

        # Pasta com index.html
        if os.path.isdir(local_path) and self._has_index(local_path):
            return super().do_GET()

        # Fallback SPA → index.html (mantém query string)
        self.path = "/index.html"
        if parsed.query:
            self.path = f"/index.html?{parsed.query}"
        return super().do_GET()

    @staticmethod
    def _has_index(directory: str) -> bool:
        return os.path.isfile(os.path.join(directory, "index.html"))

    def log_message(self, format: str, *args) -> None:  # noqa: A003
        print("%s - %s" % (self.address_string(), format % args))


def main() -> None:
    parser = argparse.ArgumentParser(description="SPA static server")
    parser.add_argument("--root", default="dist", help="Pasta a servir (padrão: dist)")
    parser.add_argument("--port", type=int, default=8000, help="Porta (padrão: 8000)")
    parser.add_argument("--host", default="0.0.0.0", help="Host (padrão: 0.0.0.0)")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    if not root.is_dir():
        raise SystemExit(f"Pasta não encontrada: {root}")

    # Garante MIME types modernos
    mimetypes.add_type("application/javascript", ".js")
    mimetypes.add_type("text/css", ".css")
    mimetypes.add_type("image/svg+xml", ".svg")

    handler = lambda *a, **k: SpaHandler(*a, directory=str(root), **k)  # noqa: E731
    server = ThreadingHTTPServer((args.host, args.port), handler)

    print(f"Servindo SPA em http://127.0.0.1:{args.port}/  (root={root})")
    print("Ctrl+C para parar.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nEncerrado.")


if __name__ == "__main__":
    main()
