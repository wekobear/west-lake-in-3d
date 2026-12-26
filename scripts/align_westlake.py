#!/usr/bin/env python3
"""R47 comparison for the frozen seven-source batch. No network or archive writes."""
import argparse
import hashlib
import json
from pathlib import Path
from time import perf_counter

import numpy as np
import rasterio
import shapely as sh

from lake_buildings import skyline
from lake_figure import figure
from lake_rasters import terrain, cover
from lake_vectors import extract, historic, overpass, water_metrics, BAI, SU
from westlake_geo import ROOT, CORE, SKYLINE, SOURCES

ARCHIVE = Path("/Volumes/西湖入画 v0.1.1/mac-mini-blender-60-4k-https")
META = ROOT / "data/alignment"
OUT = ROOT / "data/processed"


def read(path):
    return json.loads(path.read_bytes())


def clean(obj):
    if isinstance(obj, (float, np.floating)):
        return round(float(obj), 6)
    if isinstance(obj, np.integer):
        return int(obj)
    if isinstance(obj, (list, tuple)):
        return [clean(v) for v in obj]
    if isinstance(obj, dict):
        return {k: clean(v) for k, v in obj.items()}
    return obj


def dump(path, obj):
    data = json.dumps(clean(obj), allow_nan=False, ensure_ascii=False, separators=(",", ":"))
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(data+"\n", encoding="utf-8")
    tmp.replace(path)


def sha(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def verify_inputs(archive):
    receipts = read(META / "acquisition.json")
    assets = {f"data/raw/{s.key}/{a.filename}" for s in SOURCES if s.batch for a in s.assets}
    if assets != {r["path"] for r in receipts["files"]} or len(assets) != 11:
        raise ValueError("七源清单不完整")
    files = {}
    for r in receipts["files"]:
        path = ROOT / r["path"]
        if path.stat().st_size != r["bytes"] or sha(path) != r["sha256"]:
            raise ValueError(f"{path.name} 与采集版不同，先核对时相，不能沿用本报告")
        files.setdefault(r["source"], []).append(path)
    for name, expected in receipts["baseline"].items():
        if sha(archive / name) != expected:
            raise ValueError(f"R47 输入不同 {name}")
    return files


def compare(archive, files):
    geo = archive / "work/geo"
    base, layout, routes = (read(geo / f"{f}.json") for f in ("base", "layout", "verified"))
    guide = read(archive / "outputs/guide/data.json")
    if routes != guide["routes"] or any(v != guide[k] for k,v in base.items() if k != "routes"):
        raise ValueError("导览和基线有漂移，先复核版本")
    if any(layout[k] != base[k] for k in ("bai", "su", "bridges", "towers", "spots")):
        raise ValueError("场景与导览坐标不一致")
    fresh, ids, osm_time = overpass(files["osm"][0])
    old, tags, old_time = historic(geo / "kumi.xml")
    pbf, axes, buildings, pbf_time = extract(files["geofabrik"][0])
    water = water_metrics(old, fresh, pbf, base, axes, routes, buildings)
    print("水域、两堤八桥及十条路线比对完成")
    stats, picks, rows = skyline(buildings, layout, tags, files["cnbh"][0])
    dump(OUT / "east.json", rows)
    figure(old, fresh, rows, ROOT / "docs/小瀛洲岸线对照.svg")
    dump(OUT / "buildings_xy.json", [[key, sh.geometry.mapping(g), t] for key, g, t in buildings])
    dump(META / "building_review.json", picks)
    print("完成东岸建筑关联", stats["n_match"])
    relief = terrain(files["dem"][0], geo / "ground.npz", OUT)
    cover_stats = cover(files, fresh, base, OUT)
    times = dict(historic=old_time, osm=osm_time, geofabrik=pbf_time)
    dump(META / "summary.json", dict(timestamps=times, lake_members=len(ids),
         lake=water, terrain=relief, skyline=stats, vegetation=cover_stats, building_count=len(buildings)))
    dump(META / "r63_reference.json", {
        "crs": {"origin_lonlat":[120.14,30.245], "metres_per_degree":[96250,110857],
                "axes":"east,north,up", "lake_level_EGM2008_m":7.5, "glb":"X,Z,-Y",
                "core": CORE, "skyline": SKYLINE},
        "attribution": "© OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright",
        "osm_time": osm_time, "osm_relation_2308774_xy": sh.geometry.mapping(fresh),
        "water_added_xy": sh.geometry.mapping(fresh-old), "water_removed_xy": sh.geometry.mapping(old-fresh),
        "axis_xy": {str(k):list(axes[k][0].coords) for k in BAI+SU},
        "bridges":water["bridges"], "r47_spots": base["spots"], "r47_towers":base["towers"]})
    artifacts = [OUT / n for n in ("east.json", "buildings_xy.json", "profiles.npz",
                                    "core_canopy_1m.npz", "skyline_10m.npz")]
    artifacts += [META / n for n in ("summary.json", "r63_reference.json", "building_review.json", "acquisition.json")]
    dump(META / "products.json", [{"path":str(p.relative_to(ROOT)), "sha256":sha(p),
                                   "bytes":p.stat().st_size} for p in artifacts])


def validate():
    for item in read(META / "products.json"):
        p = ROOT / item["path"]
        if p.stat().st_size != item["bytes"] or sha(p) != item["sha256"]:
            raise ValueError(f"产物不匹配 {p}")
    s = read(META / "summary.json")
    if s["lake"]["pbf_to_osm"]["xor"] > 1 or len(s["lake"]["routes"]) != 10:
        raise ValueError("水域或路线复核失败")
    with np.load(OUT/"skyline_10m.npz") as data:
        a, _, x0, _, b, y0 = data["affine"]
        i,j = int(-y0 / b), int(-x0 / a)
        if data["wc"][i,j] != 80 or data["SCL"][i,j] != 6:
            raise ValueError("湖心分类交叉验证失败")
    if not all(p["abs_m"]["n"] > 0 for p in s["terrain"]["profiles"].values()):
        raise ValueError("地形剖面缺失")
    if not s["skyline"]["n_match"] or len(s["vegetation"]["zones"]) != 4:
        raise ValueError("建筑或植被分区缺失")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", type=Path, default=ARCHIVE, help="R47 工程根目录，只读")
    parser.add_argument("--verify", action="store_true", help="只核验输入与已有产物")
    args = parser.parse_args()
    start = perf_counter()
    for folder in (OUT, META):
        if not folder.resolve().is_relative_to(ROOT):
            raise ValueError("目录超出工作树")
    files = verify_inputs(args.archive)
    print("七源 11 件与 R47 输入 SHA256 已匹配")
    if not args.verify:
        OUT.mkdir(exist_ok=True, parents=True)
        with rasterio.Env(GDAL_NUM_THREADS="2", GDAL_CACHEMAX=256000000):
            compare(args.archive, files)
    validate()
    print(f"全部产物校验通过，耗时 {perf_counter()-start:.2f} 秒")


if __name__ == "__main__":
    main()
