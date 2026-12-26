"""Read-only OSM extraction, lake and R47 geometry comparisons. XY in project metres."""
import json
import xml.etree.ElementTree as ET

import numpy as np
import osmium as osm
import shapely as sh
from shapely.ops import polygonize_full

from plan_westlake_fetch import local
from westlake_geo import SKYLINE

LAKE_ID = 2308774
BAI = (4326974, 29416781, 28538285, 28538286, 28538289, 28538290)
SU = (4335991, 975869980, 30072125, 30072127, 30075392, 30075393, 30072130,
      30072131, 30072139, 30072138, 30072144, 30072145, 30072147, 30072148)
LIMIT = sh.box(*local(*SKYLINE[:2]), *local(*SKYLINE[2:]))


def xy(lon, lat):
    return tuple(round(x, 3) for x in local(float(lon), float(lat)))


def point(g):
    return [round(v, 3) for v in g.centroid.coords[0]]


def rings(lines):
    _, cuts, dangles, invalid = polygonize_full(lines)
    if any(not g.is_empty for g in (cuts, dangles, invalid)):
        raise ValueError("西湖边界未闭合")
    geom = sh.build_area(sh.MultiLineString(lines))
    if geom.is_empty or not geom.is_valid:
        raise ValueError("无效水域")
    return geom


def overpass(path):
    doc = json.loads(path.read_bytes())
    els = doc["elements"]
    nodes = {e["id"]: xy(e["lon"], e["lat"]) for e in els if e["type"] == "node"}
    ways = {e["id"]: [nodes[k] for k in e["nodes"]] for e in els if e["type"] == "way"}
    rel = next(e for e in els if e["type"] == "relation" and e["id"] == LAKE_ID)
    ids = [e["ref"] for e in rel["members"] if e["type"] == "way"]
    return rings([ways[k] for k in ids]), ids, doc["osm3s"]["timestamp_osm_base"]


def historic(path):
    root = ET.parse(path)
    nodes = {e.get("id"): xy(e.get("lon"), e.get("lat")) for e in root.iterfind("node")}
    rel = root.find(f"relation[@id='{LAKE_ID}']")
    ids = {m.get("ref") for m in rel.findall("member") if m.get("type") == "way"}
    lines, buildings = [], {}
    for way in root.iterfind("way"):
        tags = {t.get("k"): t.get("v") for t in way.findall("tag")}
        key = way.get("id")
        if key not in ids and "building" not in tags:
            continue
        coords = [nodes[v.get("ref")] for v in way.findall("nd") if v.get("ref") in nodes]
        if key in ids:
            lines.append(coords)
        if "building" in tags and len(coords) > 3:
            buildings[tuple(coords[:-1])] = (int(key), tags)
    return rings(lines), buildings, root.find("meta").get("osm_base")


def extract(pbf):
    """Use libosmium for complete ways and building multipolygons; retain source IDs."""
    source = osm.io.File(str(pbf), "pbf")
    with osm.io.Reader(source) as reader:
        stamp = reader.header().get("osmosis_replication_timestamp")
    proc = osm.FileProcessor(source).with_locations().with_areas(osm.filter.KeyFilter("building", "water"))
    proc.with_filter(osm.filter.EntityFilter(osm.osm.WAY | osm.osm.AREA))
    proc.with_filter(osm.filter.KeyFilter("building", "water", "highway", "bridge", "natural"))
    wkb = osm.geom.WKBFactory()
    axes, buildings, lake = {}, [], None
    for e in proc:
        if e.is_way():
            if e.id in BAI + SU:
                axes[e.id] = (sh.LineString([xy(n.lon, n.lat) for n in e.nodes]), dict(e.tags))
            continue
        is_lake = not e.from_way() and e.orig_id() == LAKE_ID
        if not is_lake and ("building" not in e.tags or e.tags["building"] == "no"):
            continue
        ring = next(iter(e.outer_rings()), None)
        if ring is None:
            continue
        if not is_lake and not (120.01 < ring[0].lon < 120.32 and 30.14 < ring[0].lat < 30.37):
            continue
        g = sh.from_wkb(bytes.fromhex(wkb.create_multipolygon(e)))
        g = sh.transform(g, lambda p: np.round((p - [120.14, 30.245]) * [96250, 110857], 3))
        if is_lake:
            lake = g
        elif g.intersects(LIMIT) and g.area > 0:
            if not g.is_valid:
                g = sh.make_valid(g)
            tags = {k: e.tags[k] for k in ("name", "building", "building:levels", "height") if k in e.tags}
            buildings.append((("w" if e.from_way() else "r") + str(e.orig_id()), g, tags))
    if lake is None or not lake.is_valid or not buildings:
        raise ValueError("未读到有效西湖关系或建筑")
    buildings.sort(key=lambda row: row[0])
    return lake, axes, buildings, stamp


def boundary_dist(a, b):
    # Sample each connected ring separately, including tiny islands.
    segments = sh.get_parts(a.boundary)
    pts = np.concatenate([sh.line_interpolate_point(r, np.arange(0, r.length, 2)) for r in segments])
    tree = sh.STRtree(sh.get_parts(b.boundary))
    d = sh.distance(pts, tree.geometries[tree.nearest(pts)])
    return dict(n=len(d), mean=round(d.mean(), 3), p95=round(np.percentile(d, 95), 3),
                max=round(d.max(), 3), at=point(pts[d.argmax()]))


def comparison(a, b):
    extra, removed = b - a, a - b
    return dict(before=round(a.area, 3), after=round(b.area, 3),
                gained=round(extra.area, 3), lost=round(removed.area, 3),
                xor=round(extra.area + removed.area, 3),
                iou=round((a & b).area / (a | b).area, 7),
                forward=boundary_dist(a, b), reverse=boundary_dist(b, a))


def main_basin(geom):
    parts = list(sh.get_parts(geom))
    return sh.union_all([max(parts, key=lambda g: g.area),
                         next(g for g in parts if g.bounds[1] > -600 and g.bounds[3] < -200
                              and g.area > 30000 and g.centroid.x > 0)])


def islands(water):
    outer = max(sh.get_parts(water), key=lambda p: p.area)
    return [sh.Polygon(r) for r in outer.interiors]


def water_metrics(old, fresh, regional, base, axes, verified, buildings):
    web = sh.union_all([sh.Polygon(a[0], a[1:]) for a in base["water"]])
    model = main_basin(web)
    result = {"archive_to_osm": comparison(old, fresh), "pbf_to_osm": comparison(regional, fresh),
              "model_to_osm": comparison(model, fresh), "model_full_area": round(web.area, 3),
              "rings": [], "islands": [], "bridges": [], "dikes": {}, "routes": []}
    for g in (old, fresh, regional, model):
        result["rings"].append([len(sh.get_parts(g)), sum(len(p.interiors) for p in sh.get_parts(g))])
    for idx, g in enumerate(sorted(islands(model), key=lambda p: -p.area)):
        target = max(islands(fresh), key=lambda p: p.intersection(g).area)
        if g.intersects(target):
            result["islands"].append(dict(rank=idx+1, xy=point(g), **comparison(g, target)))
        else:
            result["islands"].append(dict(rank=idx+1, xy=point(g), before=g.area, after=None))
    island_box = sh.box(-180, -620, 250, -220)
    result["xiaoyingzhou_source_xor"] = round(((fresh ^ old) & island_box).area, 3)
    result["source_changes"] = sorted(
        [dict(kind=kind, area=round(part.area, 3), xy=point(part),
              bounds=[round(x, 2) for x in part.bounds])
         for kind, g in (("gained", fresh - old), ("lost", old - fresh))
         for part in sh.get_parts(g) if part.area > 1], key=lambda a: -a["area"])
    result["inner_lake"] = comparison(min(sh.get_parts(model), key=lambda p: p.area),
                                      min(sh.get_parts(fresh), key=lambda p: p.area))
    changes = []
    for sign, patch in (("new_water", fresh - model), ("model_water", model - fresh)):
        for part in sh.get_parts(patch):
            if part.area >= 10:
                changes.append(dict(kind=sign, area=round(part.area, 2), xy=point(part),
                                    bounds=[round(x, 2) for x in part.bounds]))
    result["patches"] = sorted(changes, key=lambda c: -c["area"])[:30]
    for key, ids in (("bai", BAI), ("su", SU)):
        now = sh.line_merge(sh.MultiLineString([axes[k][0] for k in ids]))
        prev = sh.LineString(base[key])
        result["dikes"][key] = dict(before=prev.length, after=now.length,
                                    hausdorff=prev.hausdorff_distance(now))
    bridges = []
    for name, x, y, deg, half, width, slot in base["bridges"]:
        candidates = [(k, line) for k, (line, t) in axes.items() if t.get("name") == name and t.get("bridge")]
        if len(candidates) != 1:
            raise ValueError(f"需重配桥位 {name}")
        key, line = candidates[0]
        bridges.append(line)
        result["bridges"].append(dict(name=name, way=key, xy=point(line),
            shift=line.centroid.distance(sh.Point(x, y)), length=line.length, old=2*half,
            axis_water=line.intersection(fresh).length, model_water=line.intersection(model).length,
            slot=2*slot))
    corridor = sh.union_all([l.buffer(.05) for l in bridges])
    approach = sh.LineString(base["bai"][15:17]).buffer(.05)
    tree = sh.STRtree([b[1] for b in buildings])
    for key, routes in verified.items():
        for i, route in enumerate(routes):
            p = sh.LineString([q[:2] for q in route])
            invalid = []
            for water in (web, fresh, regional):
                raw = p - water if key == "san" else (p & water) - corridor
                invalid.append([round(raw.length, 3), round((raw - approach).length, 3)])
            hits = tree.query(p, predicate="intersects")
            overlaps = [dict(id=buildings[j][0], m=round((p & buildings[j][1]).length, 3))
                        for j in hits if (p & buildings[j][1]).length > .01]
            result["routes"].append(dict(route=f"{key}{i+1}", length=round(p.length, 3),
                                         invalid=invalid, buildings=overlaps))
    return result
