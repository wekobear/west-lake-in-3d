"""Read-only local tour. Local files take precedence over six archival assets."""
import errno
import json
import urllib.error
import urllib.request
import http.server
import os
from pathlib import Path
import re
import sys
from urllib.parse import unquote
import webbrowser

ROOT = Path(__file__).resolve().parent
ARCHIVE = Path(os.environ.get(
    'WESTLAKE_ARCHIVE_GUIDE',
    '/Volumes/西湖入画 v0.1.1/mac-mini-blender-60-4k-https/outputs/guide',
)).expanduser().resolve()
FOLDERS = {'detail', 'film', 'frames'}
FILES = {'lake.glb', 'crowns.bin', 'bosque.bin'}


def resource(target):
    # Reject ambiguous paths before any filesystem normalization, including
    # encoded separators, nested encodings and aliases through symlinks.
    path = unquote(target.partition('?')[0], errors='strict')
    if path == '/':
        path = '/index.html'
    parts = path[1:].split('/')
    if (not path.startswith('/') or re.search(r'[\\%\x00-\x1f]', path)
            or any(not p or p.startswith('.') for p in parts)):
        raise PermissionError
    fallback = parts[0] in FOLDERS and len(parts) > 1 or path[1:] in FILES
    for base in (ROOT, ARCHIVE) if fallback else (ROOT,):
        file = base.joinpath(*parts)
        if file.resolve() != file:
            raise PermissionError
        if file.is_file():
            return file
    raise FileNotFoundError


def interval(value, size):
    match = re.fullmatch(r'bytes=([0-9]{0,19})-([0-9]{0,19})', value)
    if not match or not any(match.groups()):
        raise ValueError
    left, right = match.groups()
    start = int(left) if left else max(0, size - int(right))
    end = min(size - 1, int(right)) if left and right else size - 1
    if not 0 <= start <= end < size:
        raise ValueError
    return start, end


class LakeServer(http.server.ThreadingHTTPServer):
    request_queue_size = 128


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 15

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            pass
        except OSError as exc:
            # macOS sendfile reports ENOTCONN if the client cancels a segment
            # on a chapter seek. Do not suppress unrelated filesystem errors.
            if exc.errno != errno.ENOTCONN:
                raise

    def log_message(self, *args):
        pass

    def weather(self):
        # Fixed upstream. Distinguish a successful request to the local
        # transport from the provider's status, including rate limiting.
        url = ('https://api.open-meteo.com/v1/forecast?latitude=30.2431&longitude=120.1489'
               '&current=temperature_2m,weather_code,wind_speed_10m,cloud_cover,visibility,'
               'relative_humidity_2m,precipitation&daily=sunrise,sunset&timezone=Asia%2FShanghai'
               '&forecast_days=1&wind_speed_unit=ms&timeformat=unixtime')
        try:
            with urllib.request.urlopen(url, timeout=3.2) as upstream:
                result = dict(status=upstream.status, data=json.loads(upstream.read(65536)))
        except urllib.error.HTTPError as exc:
            result = dict(status=exc.code)
        except (ValueError, OSError):
            result = dict(status=0)
        payload = json.dumps(result).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(payload)

    def send_head(self):
        if self.path == '/weather.json':
            return self.weather()
        try:
            path = resource(self.path)
            stat = path.stat()
        except (PermissionError, ValueError, RuntimeError):
            return self.send_error(403)
        except OSError:
            return self.send_error(404)
        size = stat.st_size
        etag = f'"{stat.st_ino:x}-{stat.st_mtime_ns:x}-{size:x}"'
        modified = self.date_time_string(stat.st_mtime)
        if self.headers.get('If-None-Match') == etag:
            self.send_response(304)
            self.send_header('ETag', etag)
            self.end_headers()
            return None
        req = self.headers.get('Range')
        if self.headers.get('If-Range', etag) not in (etag, modified):
            req = None
        try:
            start, end = interval(req, size) if req else (0, size - 1)
        except ValueError:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.send_header('Content-Length', '0')
            self.end_headers()
            return None
        f = path.open('rb')
        try:
            f.seek(start)
            self.limit = end - start + 1
            self.send_response(206 if req else 200)
            if req:
                self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
            self.send_header('Content-Type', self.guess_type(path.name))
            self.send_header('Content-Length', str(self.limit))
            self.send_header('X-Content-Type-Options', 'nosniff')
            self.send_header('Accept-Ranges', 'bytes')
            if path == ROOT / 'data.json':
                self.send_header('X-Westlake-Weather', 'local')
            self.send_header('Last-Modified', modified)
            self.send_header('ETag', etag)
            cache = 'private, max-age=3600' if ARCHIVE in path.parents else 'no-cache'
            self.send_header('Cache-Control', cache)
            self.end_headers()
            return f
        except BaseException:
            f.close()
            raise

    def copyfile(self, source, dest):
        # Flush headers first. A blocking socket can stream a large segment
        # straight from the mounted image without buffering it in Python.
        if self.limit >= 1024 * 1024:
            dest.flush()
            self.connection.sendfile(source, offset=source.tell(), count=self.limit)
            return
        while self.limit:
            data = source.read(min(self.limit, 256 * 1024))
            if not data:
                break
            dest.write(data)
            self.limit -= len(data)


if __name__ == '__main__':
    port = int(os.getenv('XH_PORT', '5209'))
    host = os.getenv('XH_HOST', '127.0.0.1')
    with LakeServer((host, port), Handler) as server:
        url = f"http://{'127.0.0.1' if host == '0.0.0.0' else host}:{server.server_port}/"
        print('西湖入画　' + host + '　' + url + '　按 Ctrl+C 停止', flush=True)
        if '--open' in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
