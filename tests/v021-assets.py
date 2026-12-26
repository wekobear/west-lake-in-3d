"""Read every archive page through the same origin as the browser."""
from http.client import HTTPConnection
import json
import os
import struct
from urllib.parse import quote

host = HTTPConnection("127.0.0.1", int(os.getenv("XH_PORT", "5230")), timeout=30)
def get(name):
    host.request("GET", "/detail/" + quote(name))
    response = host.getresponse()
    assert response.status == 200, (name, response.status)
    return response.read()

manifest = json.loads(get("models.json"))
total = 0
seen = set()
for name, (size, sources) in manifest["files"].items():
    payload = get(name)
    magic, version, length, n, kind = struct.unpack_from("<4sIII4s",payload)
    assert magic == b"glTF" and version == 2 and kind == b"JSON"
    assert len(payload) == size == length
    doc = json.loads(payload[20:20+n])
    binary, kind = struct.unpack_from("<I4s", payload, 20+n)
    assert kind == b"BIN\0" and n + 28 + binary == length
    assert {str(row["extras"]["sourceId"]) for row in doc["nodes"]} == set(sources)
    for source in sources:
        assert manifest["src"][source]["file"] == name and source not in seen
        seen.add(source)
    for view in doc["bufferViews"]:
        assert view.get("byteOffset",0) + view["byteLength"] <= binary
    total += length

assert len(manifest["files"]) == 109 and len(seen) == len(manifest["src"]) == 531
assert len(get("matrices.bin")) == manifest["placed"] * 64
print(f'{len(manifest["files"])} complete GLBs, {len(seen)} meshes, {total:,} bytes, {manifest["placed"]:,} transforms')
