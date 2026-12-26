"""Read-only local tour. Local files take precedence over six archival assets."""
import errno
from io import BytesIO
import json
import urllib.error
import urllib.request
import http.server
import os
from pathlib import Path
import plistlib
import re
import subprocess
import sys
from urllib.parse import unquote
import webbrowser
import zlib

ROOT = Path(__file__).resolve().parent


def archive_guide():
    if location := os.getenv('WESTLAKE_ARCHIVE_GUIDE'):
        return Path(location).expanduser().resolve()
    # Resolve the mounted volume by name, including a nonstandard mount point.
    if sys.platform == 'darwin':
        try:
            info = subprocess.check_output(
                ['/usr/sbin/diskutil', 'info', '-plist', '西湖入画 v0.1.1'],
                stderr=subprocess.DEVNULL, timeout=3)
            mount = plistlib.loads(info).get('MountPoint')
            if mount:
                return Path(mount).resolve() / 'mac-mini-blender-60-4k-https/outputs/guide'
        except (OSError, subprocess.SubprocessError, plistlib.InvalidFileException):
            pass
    return ROOT


ARCHIVE = archive_guide()
FOLDERS = {'detail', 'film', 'frames'}
FILES = {'lake.glb', 'crowns.bin', 'bosque.bin'}
PUBLIC_TYPES = {'.css', '.js', '.json', '.bin', '.glb', '.jpg', '.png', '.webp', '.mp4'}
CODE_TYPES = {'.html', '.css', '.js'}
NO_STORE = 'no-store, no-cache, must-revalidate, max-age=0'
LOCAL_PATH = re.compile(rb'/(?:Users|Volumes|home|private|tmp|var|mnt|media)/|(?<![a-z])[a-z]:[\\/]|file:///', re.I)


def private_text(kind, data):
    key, value = data.split(b'\0', 1)
    if kind == b'zTXt':
        value = zlib.decompress(value[1:])
    elif kind == b'iTXt':
        language, translated, text = value[2:].split(b'\0', 2)
        value = zlib.decompress(text) if value[0] else text
        key = b'\0'.join((key, language, translated))
    return LOCAL_PATH.search(key + b'\0' + value) or value.lstrip().startswith((b'/', b'\\\\'))


def public_png(raw):
    """Drop private text only. Preserve IDAT, colour profiles and all other chunks verbatim."""
    if not raw.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError
    start = offset = 8
    clean = [raw[:8]]
    while offset + 12 <= len(raw):
        kind = raw[offset + 4:offset + 8]
        end = offset + 12 + int.from_bytes(raw[offset:offset + 4], 'big')
        if end > len(raw):
            raise ValueError
        if kind in (b'tEXt', b'iTXt', b'zTXt') and private_text(kind, raw[offset + 8:end - 4]):
            clean.append(raw[start:offset])
            start = end
        if kind == b'IEND':
            clean.append(raw[start:end])
            return b''.join(clean)
        offset = end
    raise ValueError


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
        if self.path.partition('?')[0] == '/weather.json':
            return self.weather()
        try:
            path = resource(self.path)
            if path.suffix not in PUBLIC_TYPES and path not in (ROOT / 'index.html', ROOT / 'roam.html', ROOT / 'sources.html', ROOT / 'vendor/LICENSE'):
                raise PermissionError
            stat = path.stat()
            # Filter the mounted read-only archive too. All HTTP validators
            # and byte ranges must refer to this same public representation.
            png = public_png(path.read_bytes()) if path.suffix == '.png' else None
        except (PermissionError, ValueError, RuntimeError, zlib.error):
            return self.send_error(403)
        except OSError:
            return self.send_error(404)
        size = len(png) if png is not None else stat.st_size
        etag = f'"{stat.st_ino:x}-{stat.st_mtime_ns:x}-{size:x}"'
        modified = self.date_time_string(stat.st_mtime)
        # Never revalidate an old application shell or any part of its ES
        # module graph. Large model and film responses still support caching.
        code = path.suffix in CODE_TYPES
        if not code and self.headers.get('If-None-Match') == etag:
            self.send_response(304)
            self.send_header('ETag', etag)
            self.end_headers()
            return None
        req = self.headers.get('Range')
        if (code and 'If-Range' in self.headers) or self.headers.get('If-Range', etag) not in (etag, modified):
            req = None
        try:
            start, end = interval(req, size) if req else (0, size - 1)
        except ValueError:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.send_header('Content-Length', '0')
            if code:
                self.send_header('Cache-Control', NO_STORE)
            self.end_headers()
            return None
        f = BytesIO(png) if png is not None else path.open('rb')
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
            if code:
                self.send_header('Cache-Control', NO_STORE)
            else:
                self.send_header('Last-Modified', modified)
                self.send_header('ETag', etag)
                cache = 'private, max-age=3600' if png is None and ARCHIVE != ROOT and ARCHIVE in path.parents else 'no-cache'
                self.send_header('Cache-Control', cache)
            self.end_headers()
            return f
        except BaseException:
            f.close()
            raise

    def copyfile(self, source, dest):
        # Flush headers first. A blocking socket can stream a large segment
        # straight from the mounted image without buffering it in Python.
        if self.limit >= 1024 * 1024 and not isinstance(source, BytesIO):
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
