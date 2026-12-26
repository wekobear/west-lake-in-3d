"""Structural checks independent of the optional geographic build environment."""
from collections import Counter
import os
from pathlib import Path
from struct import iter_unpack, unpack_from
import subprocess
import sys
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
path = ROOT/'guide/hangzhou.bin'
data = path.read_bytes()
magic, buildings, parts, trees, length = unpack_from('<4sIIII', data)
assert magic == b'XH02' and (buildings, parts, trees) == (25265, 25279, 136360)
assert 20+length+8*trees == len(data) < 5_000_000
png = path.with_name('region.png').read_bytes()
assert len(png) < 5_000_000 and unpack_from('>II', png, 16) == (1920, 1920)
cursor = 20
sources = Counter()
far = 0
for i in range(parts):
    base, height, source, n, points, tris = unpack_from('<hHHHHH', data, cursor)
    cursor += 12
    assert -5 <= base <= 2040 and 12 <= height <= 1600 and 0 <= source <= 4
    sources[source] += 1
    rings = unpack_from(f'<{n}H', data, cursor)
    assert min(rings) >= 3 and sum(rings) == points
    cursor += n*2
    xy = list(iter_unpack('<hh', data[cursor:cursor+points*4]))
    far += int(xy[0][0] > 6200)
    cursor += points*4
    assert tris % 3 == 0 and max(unpack_from(f'<{tris}H', data, cursor)) < points
    for a,b,c in iter_unpack('<HHH', data[cursor:cursor+tris*2]):
        x,y = xy[a]
        assert (xy[b][0]-x)*(xy[c][1]-y) > (xy[c][0]-x)*(xy[b][1]-y)
    cursor += tris*2
# One of the 132 gap buildings contains two disjoint footprints.
assert sources[1] == 602 and sources[2] == 133 and far > 8000
assert cursor == 20+length
zones = [(-650,750,0,1370), (-1100,1800,1060,2550), (-450,-2470,820,-1770), (250,-1550,780,-1080)]
coverage = [0]*len(zones)
for x,y,z,h in iter_unpack('<hhhh', data[cursor:]):
    assert -5600 <= x <= 5605 and -5605 <= y <= 5605 and 12 <= h <= 140 and 0 <= z < 2000
    for j,(x0,y0,x1,y1) in enumerate(zones):
        coverage[j] += x0 <= x <= x1 and y0 <= y <= y1
assert min(coverage) > 50
print(buildings, 'OSM features', parts, 'parts', sources, trees, 'crowns', coverage, len(data), len(png))

# Let the OS allocate temporary ports. Only read back a local byte range.
for host in (None, '0.0.0.0'):
    env = {**os.environ, 'XH_PORT':'0'}
    env.pop('XH_HOST', None)
    if host:
        env['XH_HOST'] = host
    proc = subprocess.Popen([sys.executable, '-B', str(ROOT/'guide/local.py')], env=env,
                            stdout=subprocess.PIPE, text=True)
    try:
        line = proc.stdout.readline().split()
        assert line[1] == (host or '127.0.0.1'), line
        from urllib.request import Request
        with urlopen(Request(line[2]+'hangzhou.bin', headers={'Range':'bytes=0-19'}), timeout=3) as r:
            assert r.status == 206 and r.read() == data[:20]
        print(line[1], 'Range OK')
    finally:
        proc.terminate()
        proc.wait(timeout=5)
