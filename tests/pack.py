"""Structural checks independent of the optional geographic build environment."""
from collections import Counter, defaultdict
from math import floor
import os
from pathlib import Path
from struct import iter_unpack, unpack_from
import subprocess
import sys
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
path = ROOT/'guide/hangzhou.bin'
data = path.read_bytes()
magic, buildings, parts, trees, length = unpack_from('<4sIIII', data)
assert magic == b'XH02' and (buildings, parts, trees) == (25250, 25264, 136056)
assert 20+length+8*trees == len(data) < 5_000_000
png = path.with_name('region.png').read_bytes()
assert len(png) < 5_000_000 and unpack_from('>II', png, 16) == (1920, 1920)
# Check the delivered integer data directly against the rendered GLB triangles.
# Use a uniform grid and separating axes, without requiring the geographic build stack.
sys.path.insert(0, str(ROOT/'scripts'))
from lake_surface import water_triangles

sys.path.insert(0, str(ROOT/'guide'))
from local import ARCHIVE as archive
triangles = water_triangles(archive/'lake.glb')
grid = defaultdict(list)


def cells(x0, y0, x1, y1):
    for i in range(floor(x0/32), floor(x1/32)+1):
        for j in range(floor(y0/32), floor(y1/32)+1):
            yield i, j


def bounds(pts):
    x, y = zip(*pts)
    return min(x), min(y), max(x), max(y)


def axes(pts):
    for (x, y), (u, v) in zip(pts, pts[1:]+pts[:1]):
        yield y-v, u-x


def overlap(a, b):
    for u, v in (*axes(a), *axes(b)):
        p = [x*u+y*v for x, y in a]
        q = [x*u+y*v for x, y in b]
        if max(p) < min(q) or max(q) < min(p):
            return False
    return True


def near_water(x, y, t):
    # Inside the triangle or strictly within 3 m of any of its edges.
    sides = set()
    for (u, v), (a, b) in zip(t, t[1:]+t[:1]):
        dx, dy = a-u, b-v
        ex, ey = x-u, y-v
        sides.add(dx*ey >= dy*ex)
        k = min(1, max(0, (dx*ex+dy*ey)/(dx*dx+dy*dy)))
        if (ex-k*dx)**2 + (ey-k*dy)**2 < 9:
            return True
    return len(sides)==1


area = 0
for t in triangles:
    (x,y),(a,b),(u,v) = t
    area += abs((a-x)*(v-y)-(b-y)*(u-x))/2
    for cell in cells(*bounds(t)):
        grid[cell].append(t)
assert abs(area-6301355)<2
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
    perimeter = [(x*.5,y*.5) for x,y in xy]
    nearby = [t for cell in cells(*bounds(perimeter)) for t in grid.get(cell, ())]
    far += int(xy[0][0] > 6200)
    cursor += points*4
    assert tris % 3 == 0 and max(unpack_from(f'<{tris}H', data, cursor)) < points
    for a,b,c in iter_unpack('<HHH', data[cursor:cursor+tris*2]):
        if nearby:
            roof = (perimeter[a], perimeter[b], perimeter[c])
            assert not any(overlap(roof,t) for t in nearby), ('water footprint', i)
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
    for cell in cells(x-3,y-3,x+3,y+3):
        assert not any(near_water(x,y,t) for t in grid.get(cell, ())), ('wet crown', x, y)
    for j,(x0,y0,x1,y1) in enumerate(zones):
        coverage[j] += x0 <= x <= x1 and y0 <= y <= y1
assert min(coverage) > 50
print(len(triangles), 'water triangles', round(area,2), 'm², 0 wet parts, 0 crowns within 3 m')
print(buildings, 'OSM features', parts, 'parts', sources, trees, 'crowns', coverage, len(data), len(png))

def check_range(url):
    with urlopen(Request(url+'hangzhou.bin', headers={'Range':'bytes=0-19'}), timeout=3) as r:
        assert r.status == 206 and r.read() == data[:20]


# Reuse an existing loopback preview when the caller restricts the listener.
if '--running' in sys.argv:
    check_range(f"http://127.0.0.1:{int(os.getenv('XH_PORT', '5209'))}/")
    print('Preview Range OK')
    sys.exit(0)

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
        check_range(line[2])
        print(line[1], 'Range OK')
    finally:
        proc.terminate()
        proc.wait(timeout=5)
