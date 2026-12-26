"""Run with the local server on XH_PORT (default 5209). No writes to the archival guide."""
from hashlib import sha256
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import struct
from urllib.parse import quote

host = HTTPConnection("127.0.0.1", int(os.getenv("XH_PORT", "5209")), timeout=15)
def check(target, status=200, method="GET", **headers):
    host.request(method, target, headers=headers)
    response = host.getresponse()
    data = response.read()
    assert response.status == status, (target, response.status)
    if method == "HEAD":
        assert not data
    return data, response.headers


# Reloading a previously visited phone must never validate stale executable
# resources, even when its conditional headers match the old server's ETag.
root = Path(__file__).resolve().parents[1]/'guide'
code = [root/'index.html', *root.rglob('*.js'), *root.rglob('*.css')]
for file in code:
    path = '/' + file.relative_to(root).as_posix()
    s = file.stat()
    old = f'"{s.st_ino:x}-{s.st_mtime_ns:x}-{s.st_size:x}"'
    for endpoint in (path, ('/' if path == '/index.html' else path) + '?v=old'):
        body,h = check(endpoint, **{'If-None-Match':old, 'If-Modified-Since':'Fri, 31 Dec 2099 12:00:00 GMT'})
        assert body == file.read_bytes(), endpoint
        assert h['Cache-Control'] == 'no-store, no-cache, must-revalidate, max-age=0', endpoint
        assert 'ETag' not in h and 'Last-Modified' not in h
print(len(code), "HTML/CSS/JS endpoints fresh with and without query strings")

facts, headers = check("/facts.json")
assert sha256(facts).hexdigest() == "16507d4ce9ef1e634e44e608652dacdf1fd63f41a1f3f4a552f83927e4f29410"
check("/facts.json", 304, **{"If-None-Match":headers["ETag"]})
data = json.loads(check("/data.json")[0])
spots = json.loads(facts)
assert set(spots) == set(data["routes"]) == {"su","san","duan","ping","lei"}
ends = []
for spot, info in spots.items():
    assert len(info["routes"]) == len(data["routes"][spot]) == 2
    for i, route in enumerate(info["routes"]):
        assert route["mode"] == ("boat" if spot == "san" else "walk")
        assert len(data["routes"][spot][i]) > 1
        for key in ("mapStart", "mapEnd"):
            if key in route:
                ends.append((spot, i, key, route[key]))
assert sorted(ends) == [(s, i, k, "平湖秋月北桥口") for s,i,k in (
    ("duan",0,"mapEnd"),("ping",0,"mapEnd"),("ping",1,"mapStart"))]
print("facts SHA-256 / 5 spots / 10 routes / 3 endpoints OK")

for bad in ("/../README.md","/detail/%2e%2e/index.html","/film/..%2findex.html",
            "/frames/%252e%252e/index.html","/detail/..%5cindex.html","/.git/config",
            "/detail/../","/detail/%00","/detail/%FF","/detail/%2Fetc/passwd"):
    check(bad,403)
check("/detail",404)
check("/film/lake.mp4",501,"POST")
check("/lake.glb",501,"PUT")
for val in ("bytes=-","bytes=3-1","bytes=-0","bytes=999999999-","bytes=1-2,4-7"):
    assert check("/lake.glb",416,Range=val)[1]["Content-Range"].startswith("bytes */")
for path in ("/lake.glb","/crowns.bin","/bosque.bin","/frames/B5.png","/film/lake.mp4","/detail/models.json"):
    n=int(check(path,200,"HEAD")[1]["Content-Length"])
    for span,x,y in (("0-11",0,11),("-8",n-8,n-1),(str(n-4)+"-",n-4,n-1),("5-12",5,12)):
        block,h=check(path+"?test=1",206,Range="bytes="+span)
        assert len(block)==y-x+1 and h["Content-Range"]==f"bytes {x}-{y}/{n}"
        assert h["Accept-Ranges"]=="bytes"
check("/film/lake.mp4",206,"HEAD",Range="bytes=0-1")
manifest=json.loads(check("/detail/models.json")[0])
assert len(manifest["files"])==109 and len(manifest["src"])==531
sizes=[]
for file in manifest["files"]:
    block,h=check("/detail/"+quote(file),206,Range="bytes=0-11")
    magic,version,size=struct.unpack("<4sII",block)
    assert magic==b"glTF" and version==2 and size==int(h["Content-Range"].split("/")[-1])
    sizes.append(size)
assert check("/film/lake.mp4",206,Range="bytes=4-7")[0]==b"ftyp"
print("traversal, GET/HEAD, 206/304/416, film and all 109 GLB headers OK",sum(sizes),"bytes")

# Isolate a tiny fixture from the live preview to test custom roots, local
# precedence, out-of-root links and disallowed archive fallbacks.
from tempfile import TemporaryDirectory
import runpy

scratch=Path(__file__).resolve().parents[1]/'scratch'
scratch.mkdir(exist_ok=True)
with TemporaryDirectory(dir=scratch) as tmp:
    folder=Path(tmp)
    archive=folder/'archive'
    local=folder/'local'
    for base in (local, archive):
        (base/'detail').mkdir(parents=True)
    (archive/'detail/file').write_bytes(b'archive')
    (archive/'secret').write_bytes(b'secret')
    (archive/'detail/link').symlink_to(archive/'secret')
    (local/'leak').symlink_to(archive/'secret')
    os.environ['WESTLAKE_ARCHIVE_GUIDE']=str(archive)
    resolve=runpy.run_path(str(scratch.parent/'guide/local.py'))['resource']
    resolve.__globals__['ROOT']=local
    assert resolve('/detail/file').read_bytes()==b'archive'
    (local/'detail/file').write_bytes(b'local')
    assert resolve('/detail/file').read_bytes()==b'local'
    for path in ('/leak','/detail/link','/secret'):
        try:
            resolve(path)
        except (FileNotFoundError,PermissionError):
            continue
        raise AssertionError(path)
print('custom archive, local priority and symlink confinement OK')
