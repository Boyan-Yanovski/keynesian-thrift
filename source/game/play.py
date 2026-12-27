#!/usr/bin/env python3
"""Plays Keynesian thrift from this computer and keeps its saved games in saves/ .

Run it with play.sh (or the "Keynesian thrift" launcher). It serves the game at
http://127.0.0.1:8795/ and opens it in the default browser. The page, intro film,
web app manifest and three icons are the only static files it serves. The game saves each
run after every market day:

  GET  saves/            {"saves": "Keynesian thrift", "count": n}: the game asks this to know it can save here
  GET  saves/latest      the run saved last (404 if there is none)
  PUT  saves/<name>.json writes saves/<name>.json (letters, digits, - and _; JSON from the game, at most 20 MB)

Only this computer can reach it (127.0.0.1), and a save is taken only from the
game's own page: a request naming another site, or another host, is refused.
If the game is already being served, it is opened again and nothing else starts.

It stops by itself : the launcher runs it without a window, so it
stops once it has heard nothing from the game's page for 10 minutes. An open
page asks saves/ every half minute, also in a tab at the back, so it stops about
10 minutes after the page was closed. Ctrl+C in a terminal stops it at once.

  python3 -B play.py [--port 8795] [--saves DIR] [--no-browser] [--stop-after MINUTES]

--stop-after 0 keeps it running until it is stopped.
"""
import argparse
import http.server
import json
import os
import re
import shutil
import socketserver
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = HERE / 'index.html'
INTRO = HERE / 'assets' / 'intro.mp4'
APP_FILES = {
    '/manifest.webmanifest': 'application/manifest+json',
    '/assets/app-icon-180.png': 'image/png',
    '/assets/app-icon-192.png': 'image/png',
    '/assets/app-icon-512.png': 'image/png',
    '/assets/app-icon-maskable-512.png': 'image/png',
}
MARK = 'Keynesian thrift'
NAME = re.compile(r'^[A-Za-z0-9_-]{1,100}\.json$')
MOST = 20 * 1024 * 1024


def ours(port):
    """True if the game is already being served on this port."""
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}/saves/', timeout=2) as r:
            return json.load(r).get('saves') == MARK
    except Exception:
        return False


def serve_opening(handler, path):
    """Serve the same allowlisted film and installation files in the game and editor."""
    if path in APP_FILES:
        asset = HERE / path[1:]
        if asset.is_file():
            handler.reply(200, asset.read_bytes(), APP_FILES[path])
            return True
    if path == '/assets/intro.mp4' and INTRO.is_file():
        size = INTRO.stat().st_size
        start, end = 0, size - 1
        status = 200
        rng = handler.headers.get('Range')
        if rng and rng.startswith('bytes='):
            spec = rng[6:].split(',', 1)[0].strip()
            a, _, b = spec.partition('-')
            try:
                if a == '':
                    tail = int(b)
                    start = max(0, size - tail)
                else:
                    start = int(a)
                    if b:
                        end = min(size - 1, int(b))
                if 0 <= start <= end < size:
                    status = 206
                else:
                    handler.send_response(416)
                    handler.send_header('Content-Range', f'bytes */{size}')
                    handler.end_headers()
                    return True
            except ValueError:
                start, end, status = 0, size - 1, 200
        length = end - start + 1
        handler.send_response(status)
        handler.send_header('Content-Type', 'video/mp4')
        handler.send_header('Accept-Ranges', 'bytes')
        handler.send_header('Content-Length', str(length))
        if status == 206:
            handler.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        handler.send_header('Cache-Control', 'no-cache')
        handler.end_headers()
        if handler.command != 'HEAD':
            try:
                with INTRO.open('rb') as f:
                    f.seek(start)
                    left = length
                    while left > 0:
                        chunk = f.read(min(65536, left))
                        if not chunk:
                            break
                        handler.wfile.write(chunk)
                        left -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                pass
        return True
    return False


def make_handler(saves, port):
    hosts = {f'127.0.0.1:{port}', f'localhost:{port}'}

    class Handler(http.server.BaseHTTPRequestHandler):
        server_version = 'KeynesianThrift/1'

        def log_message(self, fmt, *args):
            pass                                    # quiet: only saves are told (below)

        def reply(self, code, body=b'', kind='application/json; charset=utf-8'):
            self.send_response(code)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body)))
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(body)

        def say(self, code, what):
            self.reply(code, json.dumps(what).encode())

        def own_page(self):
            # the Host this server answers to, and no other site's page
            if self.headers.get('Host') not in hosts:
                return False
            origin = self.headers.get('Origin')
            return origin is None or origin in {f'http://{h}' for h in hosts}

        def runs(self):
            return sorted(saves.glob('*.json'), key=lambda p: p.stat().st_mtime)

        def do_GET(self):
            path = self.path.split('?', 1)[0]
            if not self.own_page():
                return self.say(403, {'error': 'not from the game'})
            self.server.heard = time.monotonic()        # the game is still open
            if path in ('/', '/index.html'):
                size = PAGE.stat().st_size
                self.send_response(200)
                self.send_header('Content-Type', 'text/html; charset=utf-8')
                self.send_header('Content-Length', str(size))
                self.send_header('Cache-Control', 'no-store')      # a rebuilt game shows at once
                self.end_headers()
                if self.command != 'HEAD':
                    with PAGE.open('rb') as f:
                        shutil.copyfileobj(f, self.wfile)
                return
            if serve_opening(self, path):
                return
            if path == '/saves/':
                return self.say(200, {'saves': MARK, 'count': len(self.runs())})
            if path == '/saves/latest':
                runs = self.runs()
                if not runs:
                    return self.say(404, {'error': 'no saved game'})
                return self.reply(200, runs[-1].read_bytes())
            self.say(404, {'error': 'not here'})

        do_HEAD = do_GET

        def do_PUT(self):
            path = self.path.split('?', 1)[0]
            name = path[len('/saves/'):] if path.startswith('/saves/') else ''
            if not self.own_page():
                return self.say(403, {'error': 'not from the game'})
            self.server.heard = time.monotonic()
            if not NAME.match(name):
                return self.say(400, {'error': 'not a save name'})
            if not self.headers.get('Content-Type', '').startswith('application/json'):
                return self.say(415, {'error': 'JSON only'})
            try:
                size = int(self.headers.get('Content-Length', ''))
            except ValueError:
                return self.say(411, {'error': 'no length'})
            if not 0 < size <= MOST:
                return self.say(413, {'error': 'too large'})
            body = self.rfile.read(size)
            try:
                data = json.loads(body)
            except ValueError:
                return self.say(400, {'error': 'not JSON'})
            if not isinstance(data, dict) or data.get('game') != MARK:
                return self.say(400, {'error': 'not a saved game'})
            saves.mkdir(parents=True, exist_ok=True)
            target = saves / name
            part = saves / (name + '.part')
            part.write_bytes(body)
            os.replace(part, target)
            print(f'saved {target.relative_to(HERE) if target.is_relative_to(HERE) else target}: '
                  f'{data.get("you", "?")}, {data.get("day", "?")} days', flush=True)
            self.say(200, {'file': f'saves/{name}'})

        def do_POST(self):
            self.say(405, {'error': 'PUT only'})

        do_DELETE = do_POST

    return Handler


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    heard = 0.0           # when the game's page last asked anything (time.monotonic)
    quiet = False         # stopped because the page had gone


def stop_when_quiet(server, minutes):
    """Stops the server once the game's page has asked nothing for this many minutes.
    time.monotonic does not count a computer's sleep."""
    most = minutes * 60
    step = min(15.0, most / 6)
    while True:
        time.sleep(step)
        if time.monotonic() - server.heard > most:
            server.quiet = True
            server.shutdown()
            return


def open_browser(url):
    try:
        subprocess.Popen(['xdg-open', url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    except OSError:
        webbrowser.open(url)


def main():
    ap = argparse.ArgumentParser(description='Play Keynesian thrift, with saved games in saves/.')
    ap.add_argument('--port', type=int, default=8795)
    ap.add_argument('--saves', default=str(HERE / 'saves'))
    ap.add_argument('--no-browser', action='store_true')
    ap.add_argument('--stop-after', type=float, default=10, metavar='MINUTES',
                    help='stop once the game has asked nothing for this long (0: never)')
    a = ap.parse_args()
    if not PAGE.exists():
        sys.exit(f'{PAGE} is missing: run python3 -B build.py first.')
    saves = Path(a.saves).resolve()

    server = None
    for port in range(a.port, a.port + 10):
        if ours(port):
            url = f'http://127.0.0.1:{port}/'
            print(f'The game is already being served at {url}; opening it again.')
            if not a.no_browser:
                open_browser(url)
            return
        try:
            server = Server(('127.0.0.1', port), make_handler(saves, port))
            break
        except OSError:
            continue
    if server is None:
        sys.exit(f'No free port between {a.port} and {a.port + 9}.')

    url = f'http://127.0.0.1:{server.server_address[1]}/'
    print(f'Keynesian thrift: {url}')
    print(f'Saved games go to {saves}')
    if a.stop_after > 0:
        print(f'Press Ctrl+C to stop. It stops by itself {a.stop_after:g} minutes after the game\'s page was closed.', flush=True)
        server.heard = time.monotonic()
        threading.Thread(target=stop_when_quiet, args=(server, a.stop_after), daemon=True).start()
    else:
        print('Press Ctrl+C to stop.', flush=True)
    if not a.no_browser:
        open_browser(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    if server.quiet:
        print(f'Nothing heard from the game for {a.stop_after:g} minutes: stopped.', flush=True)


if __name__ == '__main__':
    main()
