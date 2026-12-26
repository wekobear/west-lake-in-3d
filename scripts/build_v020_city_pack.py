"""Rebuild the local Hangzhou LOD from registered R47 layers. Never writes to inputs."""
import argparse
import json
import os
from pathlib import Path
import re
from struct import pack, unpack

import numpy as np
from PIL import Image
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter, minimum_filter
import shapely as sh
from shapely.geometry import shape
from lake_surface import water_triangles

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / 'guide'
ARCHIVE = '/Volumes/西湖入画 v0.1.1/mac-mini-blender-60-4k-https/outputs/guide'
# Fixed frame in east/north metres. Sampling at texel centres, no geographic reprojection.
LEFT, TOP, SIDE = -8000, 9600, 1920


def terrain(path):
    """Anchor the bases to the actual R47 mesh rather than to roof heights in a DSM."""
    with path.open('rb') as f:
        f.seek(12)
        size = unpack('<I', f.read(4))[0]
        f.seek(20)
        doc = json.loads(f.read(size))
        xyz = []
        for mesh in doc['meshes']:
            if not mesh['name'].startswith('湖盆'):
                continue
            for part in mesh['primitives']:
                a = doc['accessors'][part['attributes']['POSITION']]
                view = doc['bufferViews'][a['bufferView']]
                assert a['componentType'] == 5126 and 'byteStride' not in view
                f.seek(28 + size + view['byteOffset'] + a.get('byteOffset', 0))
                xyz.append(np.fromfile(f, '<f4', 3*a['count']).reshape(-1, 3))
    p = np.unique(np.vstack(xyz), axis=0)
    return LinearNDInterpolator(p[:, [0, 2]] * [1, -1], p[:, 1], fill_value=0)


def candidates(rows):
    fixes, gaps = set(), set()
    for key, r in rows.items():
        s = r['sample']
        if not s['usable']:
            continue
        if r.get('rule') == 'default' and s['shift_range'] and s['shift_range'][0]-r['height'] >= 10:
            fixes.add(key)
        elif r['overlap'] < .2 and r['area'] >= 500:
            gaps.add(key)
    assert (len(fixes), len(gaps)) == (602, 132)
    return fixes, gaps


def sample_height(poly, bh):
    x, y, u, v = poly.bounds
    j = np.arange(max(0, int((x-LEFT)/10)), min(SIDE, int((u-LEFT)/10)+1))
    i = np.arange(max(0, int((TOP-v)/10)), min(SIDE, int((TOP-y)/10)+1))
    mask = sh.contains_xy(poly, LEFT+j*10+5, TOP-i[:, None]*10-5)
    vals = bh[i[:, None], j][mask]
    valid = vals[vals > 0]
    if valid.size and valid.size >= len(vals)*.5:
        return np.median(valid)
    return None


def tag_height(tags):
    for key, scale in [('height', 1), ('building:levels', 3.2)]:
        match = re.fullmatch(r'(\d+(?:\.\d+)?)\s*m?', tags.get(key, '').strip())
        if match and 2 <= (h := float(match[1])*scale) <= 400:
            return h
    return None


def encode(poly, base, height, source):
    # Rings share vertices with constrained roof triangles. Coordinates are half metres.
    poly = sh.orient_polygons(poly)
    xy = []
    rings = []
    for ring in [poly.exterior, *poly.interiors]:
        pts = list(ring.coords)[:-1]
        rings.append(len(pts))
        xy.extend(pts)
    index = {pt: i for i, pt in enumerate(xy)}
    roof = []
    for t in sh.constrained_delaunay_triangles(poly).geoms:
        roof.extend(index[p] for p in sh.orient_polygons(t).exterior.coords[:3])
    header = pack('<hHHHHH', round(base*4), round(height*4), source, len(rings), len(xy), len(roof))
    return (header + np.asarray(rings, '<u2').tobytes() + (np.array(xy)*2).astype('<i2').tobytes()
            + np.asarray(roof, '<u2').tobytes())


def build(data, archive):
    lake = json.loads((GUIDE/'data.json').read_text())
    mapped = [sh.make_valid(sh.Polygon(r[0], r[1:])) for r in lake['water']]
    surface = sh.union_all(sh.polygons(water_triangles(archive/'lake.glb')))
    assert abs(surface.area - 6_301_355) < 2, surface.area
    water = sh.union_all([surface, *mapped])
    reserves = [sh.Point(x, y).buffer(95) for x, y, _ in lake['spots'].values()]
    reserves += [sh.LineString(lake[name]).buffer(24) for name in ('su', 'bai')]
    forbidden = sh.union_all([water.buffer(1), *reserves])
    sh.prepare(forbidden)
    ground = terrain(archive/'lake.glb')
    raster = np.load(data/'skyline_10m.npz')
    dx, _, x0, _, dy, y0 = raster['affine']
    i, j = int((TOP-y0)/dy), int((LEFT-x0)/dx)
    assert (dx, dy, x0+j*dx, y0+i*dy) == (10, -10, LEFT, TOP)
    wc, chm, bh, dsm = (np.nan_to_num(raster[k][i:i+SIDE, j:j+SIDE])
                        for k in ('wc', 'chm', 'cnbh', 'dsm_z'))
    # Southern edge of the input is slightly inside the frame.
    wc, chm, bh, dsm = [np.pad(b, ((0, SIDE-len(b)), (0, 0)), mode='edge') for b in (wc, chm, bh, dsm)]
    far = gaussian_filter(minimum_filter(dsm, 7), 3).clip(0, 510)
    rows = {r['id']: r for r in json.loads((data/'east.json').read_text())}
    fixes, gaps = candidates(rows)
    buildings, retained, sources = [], set(), [0]*5
    geoms = []
    records = json.loads((data/'buildings_xy.json').read_text())
    for key, geo, tags in records:
        geom = shape(geo)
        x, y = geom.centroid.coords[0]
        if not (-5900 < x < 10600 and -6900 < y < 9100 and geom.area >= 25):
            continue
        if sh.intersects(forbidden, geom):
            continue
        col, row = int((x-LEFT)/10), int((TOP-y)/10)
        if wc[row, col] == 80 and not (key in fixes or key in gaps):
            continue
        tagged = tag_height(tags)
        if key in fixes or key in gaps:
            h, source = rows[key]['sample']['median'], (1 if key in fixes else 2)
        elif tagged:
            h, source = tagged, 3
        else:
            s = rows.get(key, {}).get('sample', {})
            h = s.get('median') if s.get('usable') else sample_height(geom, bh)
            source = 4 if h else 0
        simplified = sh.set_precision(geom.simplify(1 if x*x+y*y < 16e6 else 2), .5)
        for poly in sh.get_parts(simplified):
            if poly.area < 10 or sh.intersects(forbidden, poly):
                continue
            buildings.append((poly, x, y, min(400, max(3, h or 6.6)), source))
            geoms.append(poly)
            retained.add(key)
            sources[source] += 1
    assert not (fixes | gaps) - retained, (fixes | gaps) - retained
    xy = np.array([(x, y) for _, x, y, _, _ in buildings])
    z = ground(xy)
    outside = (xy[:, 0] > 6100) | (xy[:, 1] > 6200) | (xy[:, 1] < -6800)
    z[outside] = far[((TOP-xy[outside, 1])/10).astype(int), ((xy[outside, 0]-LEFT)/10).astype(int)]
    records = [encode(p, base, h, src) for base, (p, _, _, h, src) in zip(z, buildings)]

    # Weighted, seeded thinning. WC class 10 is forest. Keep shoreline clumps denser.
    rng = np.random.default_rng(20261226)
    i, j = np.where((wc == 10) & (chm >= 3))
    x, y = LEFT + j*10 + 5, TOP - i*10 - 5
    r = np.hypot(x, y)
    keep = (r < 5600) & (rng.random(len(r)) < np.interp(r, [0, 1950, 3200, 5600], [1, .92, .32, .06]))
    x = x[keep] + rng.integers(-4, 5, sum(keep))
    y = y[keep] + rng.integers(-4, 5, sum(keep))
    h = chm[i[keep], j[keep]]
    # Signed int16 plan coordinates are already integral here. A small
    # conservative margin covers the chord error of the circular joins.
    clear = water.buffer(3.02).union(sh.union_all(reserves[:5]))
    sh.prepare(clear)
    valid = ~sh.intersects_xy(clear, x, y)
    hit, _ = sh.STRtree(geoms).query(sh.points(x, y), predicate='dwithin', distance=3)
    valid[hit] = False
    x, y, h = x[valid], y[valid], h[valid]
    crowns = np.column_stack([x, y, np.rint(ground(x, y)*4), np.rint(h*4)]).astype('<i2')
    sh.prepare(water)
    assert not sh.intersects(water, geoms).any()
    assert not sh.intersects_xy(clear, crowns[:, 0], crowns[:, 1]).any()
    rng.shuffle(crowns)
    buffer = pack('<4sIIII', b'XH02', len(retained), len(records), len(crowns), sum(map(len, records)))
    buffer += b''.join(records) + crowns.tobytes()
    # Coarse far relief and an occlusion/land-cover field for both terrain LODs.
    shade = gaussian_filter(np.maximum(np.clip(bh/38, 0, 1), np.clip(chm/21, 0, .9)), 1.1)
    field = np.stack([np.rint(far*.5), np.select([wc == 80, wc == 50, wc == 10], [255, 160, 64], 0),
                      np.rint(shade*31)*8], axis=-1).astype('uint8')
    assert len(buffer) < 5_000_000
    (GUIDE/'hangzhou.bin').write_bytes(buffer)
    Image.fromarray(field).save(GUIDE/'region.png', optimize=True)
    print(dict(buildings=len(retained), parts=len(records), trees=len(crowns), pack=len(buffer),
               field=(GUIDE/'region.png').stat().st_size, fixes=len(fixes), gaps=len(gaps),
               sources=sources, east3100=int(sum(xy[:, 0] > 3100)), bounds=[xy.min(0), xy.max(0)]))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--data', type=Path, default=ROOT.parent/'feat-geo-api-setup/data/processed')
    parser.add_argument('--archive', type=Path, default=Path(os.environ.get('WESTLAKE_ARCHIVE_GUIDE', ARCHIVE)))
    args = parser.parse_args()
    build(args.data, args.archive)
