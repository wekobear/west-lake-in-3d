"""Compare registered footprints to native CNBH samples. The estimates are not surveys."""
import numpy as np
from pyproj import Transformer
import rasterio as rio
from rasterio.windows import Window
import shapely as sh

from lake_vectors import point
from lake_rasters import dist

EAST = sh.box(1600, -1500, 3100, 1900)


def native_height(ds, geom):
    # Project footprint to source pixel corner coordinates before testing pixel centres.
    trans = Transformer.from_crs(4326, ds.crs, always_xy=True)
    inv = ~ds.transform

    def pixel(x, y):
        return inv @ trans.transform(x / 96250 + 120.14, y / 110857 + 30.245)
    return sh.transform(geom, pixel, interleaved=False)


def sample(ds, poly):
    x0, y0, x1, y1 = poly.bounds
    i, j = int(np.floor(x0)), int(np.floor(y0))
    w, h = int(np.ceil(x1))-i, int(np.ceil(y1))-j
    values = ds.read(1, window=Window(i-1, j-1, w+2, h+2), masked=True).filled(np.nan)
    inside = sh.contains_xy(poly, np.arange(w)[None, :]+i+.5, np.arange(h)[:, None]+j+.5)
    medians, counts = [], []
    for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        z = values[1+dy:1+dy+h, 1+dx:1+dx+w][inside]
        z = z[np.isfinite(z) & (z > 0)]
        medians.append(float(np.median(z)) if z.size else None)
        counts.append(len(z))
    n = int(inside.sum())
    robust = counts[0] >= 5 and counts[0] >= n / 2
    complete = min(counts) >= 3
    return {"pixels": n, "valid": counts[0], "median": medians[0], "usable": robust,
            "shift_range": [min(medians), max(medians)] if complete else None}


def skyline(buildings, layout, historic_tags, cnbh):
    records = layout["buildings"]
    polygons = [sh.make_valid(sh.Polygon(p)) for p, _, _ in records]
    index = sh.STRtree(polygons)
    old_idx = {i for i, p in enumerate(polygons) if EAST.covers(p.centroid)}
    east = [(key, g, tags) for key, g, tags in buildings if EAST.covers(g.centroid) and g.area >= 25]
    # Only match unique, high-overlap pairs; multi-part and split geometry stay flagged.
    rows, touched = [], set()
    with rio.open(cnbh) as ds:
        pix = native_height(ds, np.array([g for _, g, _ in east]))
        for (key, g, tags), poly in zip(east, pix):
            matches = []
            parts = []
            for j in index.query(g, predicate="intersects"):
                patch = g & polygons[j]
                overlap = patch.area
                if overlap > 0:
                    parts.append(patch)
                    if overlap > .2 * polygons[j].area:
                        touched.add(int(j))
                    matches.append((overlap/(g.area+polygons[j].area-overlap), int(j)))
            ratio = sh.union_all(parts).area/g.area if parts else 0
            iou, i = max(matches, default=(0, None))
            row = dict(id=key, xy=point(g), area=g.area, tags=tags, overlap=ratio,
                       iou=iou, sample=sample(ds, poly))
            if iou >= .7 and i in old_idx:
                coords, base, height = records[i]
                oldid, oldtags = historic_tags.get(tuple(map(tuple, coords)), (None, {}))
                rule = ("height" if "height" in oldtags else "levels" if "building:levels" in oldtags
                        else "default" if oldid and height == 6.6 else "other")
                row.update(index=i, old_way=oldid, rule=rule, z=base, height=height)
                if row["sample"]["usable"]:
                    row["delta"] = row["sample"]["median"] - height
            rows.append(row)
    counts = {}
    for row in rows:
        if "index" in row:
            idx = row["index"]
            counts[idx] = counts.get(idx, 0) + 1
    for row in rows:
        if "index" in row and counts[row["index"]] != 1:
            for k in ("index", "old_way", "rule", "z", "height", "delta"):
                row.pop(k, None)
    paired = [r for r in rows if "index" in r]
    usable = [r for r in paired if "delta" in r]
    gaps = [r for r in rows if r["overlap"] < .2]
    add = [r for r in gaps if r["sample"]["usable"] and r["area"] >= 500]
    reliable = [r for r in usable if r["rule"] == "default" and r["sample"]["shift_range"]
                and r["sample"]["shift_range"][0] - r["height"] >= 10]
    groups = {}
    for rule in ("all", "default", "levels", "height", "other"):
        group = [r for r in usable if rule == "all" or r["rule"] == rule]
        if group:
            d = np.array([r["delta"] for r in group])
            groups[rule] = dict(delta=dist(d), abs=dist(abs(d)), over10=int((abs(d) >= 10).sum()),
                                up10=int((d >= 10).sum()), down10=int((d <= -10).sum()))
    result = dict(bbox=list(EAST.bounds), n_layout=len(old_idx), n_osm=len(east), n_match=len(paired),
                  n_missing_height=len(paired)-len(usable), n_gap=len(gaps), n_gap_usable=len(add),
                  n_recheck=len(reliable), n_layout_no20=len(old_idx-touched), groups=groups,
                  n_beyond=sum(g.centroid.x>3100 and -1500<=g.centroid.y<=1900 and g.area>=25
                               for _,g,_ in buildings))
    priorities = dict(recheck=sorted(reliable, key=lambda r: -r["area"]*r["delta"])[:50],
                      add=sorted(add, key=lambda r: -r["area"]*r["sample"]["median"])[:50],
                      conflicts=sorted([r for r in usable if r["rule"] != "default"],
                                       key=lambda r: -abs(r["delta"]))[:20],
                      old_unpaired=[dict(index=i, xy=point(polygons[i]), height=records[i][2])
                                    for i in sorted(old_idx-touched)])
    return result, priorities, rows
