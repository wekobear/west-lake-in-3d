"""Clip the seven-source scene to local grids. No metric CRS substitution for R47 XY."""
import math
import numpy as np
import rasterio as rio
from rasterio.transform import Affine
from rasterio.features import geometry_mask
from rasterio.warp import reproject, Resampling
from scipy.ndimage import gaussian_filter, map_coordinates
import shapely as sh

from lake_vectors import islands
from plan_westlake_fetch import local
from westlake_geo import CORE, SKYLINE

LEVEL = 7.5  # R47 terrain.py lake datum, not a new field observation
LOCAL_TO_DEG = Affine.translation(120.14, 30.245) @ Affine.scale(1 / 96250, 1 / 110857)


def grid(box, step):
    w, s = local(*box[:2])
    e, n = local(*box[2:])
    # Whole cells within the requested frame, lattice anchored at the R47 origin.
    left, bottom = (math.ceil(x / step - 1e-8) for x in (w, s))
    right, top = (math.floor(x / step + 1e-8) for x in (e, n))
    transform = Affine(step, 0, left * step, 0, -step, top * step)
    return (top - bottom, right - left), transform


def warp(files, target, dtype, nodata, method=Resampling.nearest):
    shape, tr = target
    out = np.full(shape, nodata, dtype=dtype)
    for f in files:
        with rio.open(f) as src:
            reproject(rio.band(src, 1), out, dst_transform=LOCAL_TO_DEG @ tr,
                      dst_crs="EPSG:4326", dst_nodata=nodata, init_dest_nodata=False,
                      resampling=method, num_threads=2, warp_mem_limit=128)
    return out


def mask(g, target):
    shape, tr = target
    return geometry_mask([g.__geo_interface__], shape, tr, invert=True)


def frac(values):
    return round(100 * float(np.mean(values)), 3) if len(values) else None


def dist(x):
    a = np.array(x)
    a = a[np.isfinite(a)]
    if a.size == 0:
        return {"n": 0}
    return dict(n=int(a.size), mean=float(a.mean()), median=float(np.median(a)),
                p10=float(np.percentile(a, 10)), p90=float(np.percentile(a, 90)),
                p95=float(np.percentile(a, 95)), max=float(a.max()), min=float(a.min()))


def cover(files, water, base, out):
    wide, core, fine = grid(SKYLINE, 10), grid(CORE, 10), grid(CORE, 1)
    bands = {}
    bands["dsm_z"] = warp(files["dem"], wide, "float32", np.nan, Resampling.bilinear) - LEVEL
    bands["cnbh"] = warp(files["cnbh"], wide, "float32", np.nan)
    bands["wc"] = warp(files["worldcover"], wide, "uint8", 0)
    for f in files["sentinel2"]:
        b = f.name.split(".")[0].split("_")[-1]
        cat = b == "SCL"
        bands[b] = warp([f], wide, "uint8" if cat else "uint16", 0,
                        Resampling.nearest if cat else Resampling.bilinear)
    # Float average over valid source mask. 0 is a legitimate low canopy value.
    bands["chm"] = warp(files["chmv2"], wide, "float32", np.nan, Resampling.average)
    canopy = warp(files["chmv2"], fine, "uint8", 255)
    np.savez_compressed(out / "core_canopy_1m.npz", affine=tuple(fine[1])[:6], chm=canopy)
    np.savez_compressed(out / "skyline_10m.npz", affine=tuple(wide[1])[:6], **bands)
    col, row = [round(x) for x in ~wide[1] @ (core[1].c, core[1].f)]
    h, w = core[0]
    small = {k: a[row:row+h, col:col+w] for k, a in bands.items()}
    valid = lambda a: np.isfinite(a) if a.dtype.kind == "f" else a != 0
    stats = {"valid_pct": {k: [frac(valid(small[k])), frac(valid(a))] for k, a in bands.items()},
             "fine_valid_pct": frac(canopy != 255), "zones": {}}
    # Gushan shares a ring with the western part of Baidi. Cut at the chosen transition.
    gushan = max(islands(water), key=lambda g: g.area) & sh.box(-650, 750, 0, 1370)
    zones = {"白堤": sh.LineString(base["bai"]).buffer(15, cap_style="flat"),
             "苏堤": sh.LineString(base["su"]).buffer(15, cap_style="flat"),
             "孤山": gushan, "南屏山": sh.box(-450, -2470, 820, -1770)}
    clear = np.isin(small["SCL"], [4, 5, 6]) & (small["B02"] > 0) & (small["B03"] > 0) & (small["B04"] > 0)
    for key, zone in zones.items():
        m = mask(zone, core)
        canopy1 = canopy[mask(zone, fine)]
        c = canopy1[canopy1 != 255]
        wc = small["wc"][m & (small["wc"] != 0)]
        rgb = [small[b][m & clear] for b in ("B04", "B03", "B02")]
        stats["zones"][key] = dict(area_m2=zone.area, n10=int(m.sum()), n1=len(c),
            canopy_valid_pct=frac(canopy1 != 255), canopy3_pct=frac(c >= 3), canopy10_pct=frac(c >= 10),
            crown_m=dist(c[c >= 3]), wc_tree_pct=frac(wc == 10), wc_water_pct=frac(wc == 80),
            wc_built_pct=frac(wc == 50), s2_clear_pct=frac(clear[m]),
            s2_veg_pct=frac(small["SCL"][m & clear] == 4), s2_water_pct=frac(small["SCL"][m & clear] == 6),
            s2_median_rgb_dn=[int(np.rint(np.median(channel))) for channel in rgb])
    inside = mask(water, core)
    for key, a, use in (("wc", small["wc"] == 80, small["wc"] != 0),
                        ("s2", small["SCL"] == 6, clear)):
        stats[key + "_water_pct"] = {str(buf): frac(a[use & (inside if not buf else mask(water.buffer(-buf), core))])
                                     for buf in (0, 30)}
    return stats


def triangle_z(v, faces, samples):
    """Barycentric interpolation on actual R47 faces, not a new Delaunay mesh."""
    tris = v[faces]
    tree = sh.STRtree(sh.polygons(tris[:, :, :2]))
    k, ix = tree.query(sh.points(samples), predicate="intersects")
    z = np.full(len(samples), np.nan)
    t = tris[ix]
    edges = t[:, 1:] - t[:, :1]
    uv = np.linalg.solve(edges[:, :, :2].transpose(0, 2, 1),
                         (samples[k] - t[:, 0, :2])[:, :, None])[:, :, 0]
    z[k] = t[:, 0, 2] + (uv * edges[:, :, 2]).sum(axis=1)
    return z


def terrain(dem, ground, out):
    with rio.open(dem) as ds:
        a = ds.read(1)
        smooth = gaussian_filter(a, .72)
        matrix = ~ds.transform @ LOCAL_TO_DEG

    def get(xy, data):
        c, r = matrix @ (xy[:, 0], xy[:, 1])
        return map_coordinates(data, [r-.5, c-.5], order=1, mode="constant", cval=np.nan) - LEVEL

    with np.load(ground) as g:
        v, faces = g["v"], g["f"]
    vertices = v[np.unique(faces)]
    raw, blurred = get(vertices[:, :2], a), get(vertices[:, :2], smooth)
    delta = raw - vertices[:, 2]
    within = (np.abs(vertices[:, 0]) <= 3850) & (np.abs(vertices[:, 1]) <= 3880)
    hill = within & (vertices[:, 2] >= 50)
    stats = {"land_n": len(vertices), "valid": int(np.isfinite(raw).sum()),
             "core": dist(np.abs(delta[within])), "high": dist(np.abs(delta[hill])),
             "high_blurred": dist(np.abs(blurred[hill]-vertices[hill, 2])),
             "profiles": {}}
    profiles = {"西": ([-600, 0], [-5400, 0]), "北": ([0, 1800], [0, 5100]),
                "南": ([0, -1700], [0, -5300]), "夕照山": ([482.67, -970], [482.67, -1570])}
    samples = []
    for key, (start, end) in profiles.items():
        samples.append(np.linspace(start, end, 1 + round(math.dist(start, end) / 10)))
    all_pairs = np.vstack([*samples, [[482.67, -1232.05]]])
    model = triangle_z(v, faces, all_pairs)
    dem_z = get(all_pairs, a)
    stats["tower"] = dict(xy=all_pairs[-1].tolist(), raw=dem_z[-1], mesh=model[-1])
    offset = 0
    export = {}
    for key, xy in zip(profiles, samples):
        sl = slice(offset, offset+len(xy))
        offset += len(xy)
        prev, cur = model[sl], dem_z[sl]
        ok = np.isfinite(prev) & np.isfinite(cur)
        idx = np.where(ok)[0]
        pi, ci = (idx[np.argmax(t[ok])] for t in (prev, cur))
        worst = idx[np.argmax(np.abs(cur[ok] - prev[ok]))]
        stats["profiles"][key] = dict(start=xy[0].tolist(), end=xy[-1].tolist(), n=len(xy),
            abs_m=dist(np.abs(cur[ok]-prev[ok])), shift=math.dist(xy[pi],xy[ci]),
            mesh_peak=[*xy[pi],prev[pi]], dem_peak=[*xy[ci],cur[ci]],
            worst_xy=xy[worst].tolist(), worst_delta=cur[worst]-prev[worst])
        export[key] = np.column_stack([xy, prev, cur])
    # Same ideal observer for both surfaces. Only compare jointly valid land.
    stats["horizon"] = {}
    distances = np.arange(1200, 5501, 20)
    for side, first in (("西", 240), ("北", -30), ("南", 150)):
        az = np.arange(first, first + 61)
        rad = np.deg2rad(az)
        rays = np.column_stack((np.sin(rad), np.cos(rad)))[:, None, :] * distances[None, :, None]
        pos = rays.reshape(-1, 2)
        values = [triangle_z(v, faces, pos).reshape(len(az), -1), get(pos, a).reshape(len(az), -1)]
        valid = np.isfinite(values[0]) & np.isfinite(values[1])
        angles = [np.nanmax(np.where(valid, np.rad2deg(np.arctan2(z - 1.7, distances)), np.nan), axis=1)
                  for z in values]
        diff = angles[1]-angles[0]
        i = np.argmax(abs(diff))
        stats["horizon"][side] = dict(abs_deg=dist(abs(diff)), bias_deg=float(np.mean(diff)),
            max_at_deg=int(az[i] % 360), mesh_deg=angles[0][i], raw_deg=angles[1][i])
        export["horizon_"+side] = np.column_stack([az % 360, *angles])
    np.savez_compressed(out / "profiles.npz", **export)
    return stats
