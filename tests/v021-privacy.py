"""Check PNG metadata and HTTP representations against the local and read-only originals."""
from http.client import HTTPConnection
import os
from pathlib import Path
import re
import runpy
import struct
from urllib.parse import quote
import zlib

root = Path(__file__).resolve().parents[1]
server = runpy.run_path(str(root/'guide/local.py'))
public_png = server['public_png']
host = HTTPConnection('127.0.0.1', int(os.getenv('XH_PORT', '5230')), timeout=15)


def get(name, expected=200, method='GET', **headers):
    host.request(method, name, headers=headers)
    response = host.getresponse()
    data = response.read()
    assert response.status == expected, (name, response.status)
    assert not re.search(rb'/(Users|Volumes)/', data), name
    return data, response.headers


for url in ('/local.py', '/%6cocal.py?source', '/README.md', '/README%2emd', '/'+quote('启动.command')):
    get(url, 403)
    get(url, 403, 'HEAD')
    get(url, 403, Range='bytes=0-63')


def chunk(kind, payload):
    return struct.pack('>I', len(payload)) + kind + payload + struct.pack('>I', zlib.crc32(kind + payload))


# Exercise both compression flags, including a path in the translated keyword.
base = (root/'guide/verge.png').read_bytes()
clean = base[:-12] + chunk(b'tEXt', b'Source\0https://example.org/west-lake') + base[-12:]
path = b'File: /Volumes/example/render.blend'
for kind, data in [(b'tEXt', path), (b'zTXt', b'\0'+zlib.compress(path)),
                   (b'iTXt', b'\0\0zh\0\0'+path), (b'iTXt', b'\1\0\0\0'+zlib.compress(path)),
                   (b'iTXt', b'\0\0\0/Users/example\0Render')]:
    assert public_png(clean[:-12]+chunk(kind, b'File\0'+data)+clean[-12:]) == clean

pngs = [f for f in root.rglob('*.[pP][nN][gG]') if '.git' not in f.parts]
for f in pngs:
    raw = f.read_bytes()
    assert raw == public_png(raw) and not re.search(rb'/(Users|Volumes)/', raw), f

paths = {p.relative_to(root/'guide') for p in pngs if root/'guide' in p.parents}
for folder in server['FOLDERS']:
    paths.update(p.relative_to(server['ARCHIVE']) for p in (server['ARCHIVE']/folder).rglob('*.png')
                 if not p.name.startswith('.'))
changed = 0
for path in sorted(paths):
    url = '/'+quote(str(path))
    source = server['resource'](url).read_bytes()
    body, headers = get(url)
    assert body == public_png(source) == public_png(body), path
    changed += source != body
    assert len(body) == int(get(url, method='HEAD')[1]['Content-Length'])
    get(url, 304, **{'If-None-Match': headers['ETag']})
    sample, h = get(url+'?range', 206, Range='bytes=0-1023', **{'If-Range': headers['ETag']})
    assert sample == body[:1024] and h['Content-Range'].endswith('/'+str(len(body)))
host.close()
print('private endpoints blocked, tEXt/zTXt/iTXt OK, repository PNGs', len(pngs),
      'HTTP PNGs', len(paths), 'sanitized in memory', changed)
