"""Serve only local AEM documents and public site resources."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote
import re

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / 'migration/content'


class Preview(SimpleHTTPRequestHandler):
    def do_GET(self):
        route = unquote(urlsplit(self.path).path).strip('/')
        if '..' in route or '\\' in route:
            return self.send_error(400)
        if route.split('/')[0] in {'assets', 'blocks', 'scripts', 'icons', 'fonts', 'styles'}:
            if (ROOT / route).is_file():
                return super().do_GET()
            return self.send_error(404)
        plain = route.endswith('.plain.html')
        name = re.sub(r'(\.plain)?\.html$', '', route) or 'index'
        file = CONTENT / (name + '.html')
        status = 200 if file.is_file() else 404
        source = (file if status == 200 else CONTENT / '404.html').read_text()
        content, meta = source.split('<div class="metadata">')
        title, description = re.findall(r'<div>(?:Title|Description)</div><div>(.*?)</div>', meta, re.S)
        body = content + '</div></main><footer></footer></body>'
        if plain:
            html = body.split('<main>')[1].split('</main>')[0]
        else:
            head = (ROOT / 'head.html').read_text()
            desc = description.replace('"', '&quot;')
            html = (f'<!doctype html><html lang="en-GB"><head><meta charset="utf-8">'
                    f'<title>{title}</title><meta name="description" content="{desc}">'
                    f'{head}</head>{body}</html>')
        data = html.encode()
        self.send_response(status)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == '__main__':
    import os
    os.chdir(ROOT)
    ThreadingHTTPServer(('127.0.0.1', 3000), Preview).serve_forever()
