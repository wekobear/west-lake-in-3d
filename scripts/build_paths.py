"""Bake a walkable surface in metres from the guide geometry, not the route paint.
Run in the geographic alignment environment after align_westlake.py and
guide/craft/bake.py (requires NumPy and Shapely 2.1+).
"""
import json
import math
import struct
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.geometry import shape
from shapely.ops import substring
from shapely.affinity import rotate, translate

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "guide"
DEST = GUIDE / "pathdata" / "walk.js"
read = lambda p: json.loads(p.read_text())
data = read(GUIDE / "data.json")
ref = read(ROOT / "data/alignment/r63_reference.json")


def load_surfaces():
    # R47's selected landscape, stairs, decks and bridge meshes use baked coordinates.
    with (GUIDE / "lake.glb").open("rb") as stream:
        stream.seek(12)
        length, label = struct.unpack("<I4s", stream.read(8))
        assert label == b"JSON"
        doc = json.loads(stream.read(length))
        stream.seek(8, 1)
        buf = stream.read()

    def array(i, dim):
        acc = doc["accessors"][i]
        view = doc["bufferViews"][acc["bufferView"]]
        assert not view.get("byteStride")
        dtype = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[acc["componentType"]]
        offset = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
        return np.frombuffer(buf, dtype=dtype, offset=offset, count=acc["count"]*dim).reshape(-1, dim)

    names = {
        "湖盆 · 山脊 / 30 m DSM", "duan_core", "苏堤 · 路芯", "白堤 · 路芯", "白堤 · 滨水步道",
        "南阶与平台", "孤山路 · 北门车道", "孤山路 · 林下人行道", "ping_platform_deck",
        "ping_bridges_deck", "ping_bridges_steps", "后桥 · 分块桥面", "后桥 · 北堍接路石",
        "ping_yushulou_plinth", "映波桥 · 引坡",
    }
    names |= {b[0] + " · 桥面" for b in data["bridges"] if b[0] != "断桥"}
    supports, found, trees = [], set(), []
    for node in doc["nodes"]:
        name = node.get("name", "")
        if "translation" in node and "mesh" in node and any(
                mark in name for mark in ("肩柳", "樟树", "柳树", "桃树", "乔木", "camphor", "willow")):
            x, _, z = node["translation"]
            trees.append(sh.Point(x, -z).buffer(.68))
        if name not in names:
            continue
        found.add(name)
        assert not {"matrix", "translation", "rotation", "scale"} & node.keys()
        for prim in doc["meshes"][node["mesh"]]["primitives"]:
            vertices = array(prim["attributes"]["POSITION"], 3)[:, [0, 2, 1]] * [1., -1., 1.]
            triangles = vertices[array(prim["indices"], 1).reshape(-1, 3)]
            # Some exported two-sided paving has reversed winding.
            normal = np.cross(triangles[:, 1]-triangles[:, 0], triangles[:, 2]-triangles[:, 0])
            keep = (np.abs(normal[:, 2]) > .001) & (np.abs(normal[:, 2]) > .65*np.linalg.norm(normal, axis=1))
            supports.append(triangles[keep])
    assert names == found, names-found
    return np.concatenate(supports), trees


tri, roots = load_surfaces()
tree = sh.STRtree(sh.polygons(tri[:, :, :2]))


def heights(xy):
    """Barycentric elevation of the highest traversable triangle."""
    vert, surface = tree.query(sh.points(xy), predicate="intersects")
    a, b, c = tri[surface].transpose(1, 0, 2)
    planes = np.cross(b-a, c-a)
    z = a[:, 2] - (planes[:, :2]*(xy[vert]-a[:, :2])).sum(axis=1)/planes[:, 2]
    top = np.full(len(xy), -np.inf)
    np.maximum.at(top, vert, z)
    if not np.isfinite(top).all():
        raise ValueError(f"unsupported points: {xy[~np.isfinite(top)][:6]}")
    return top


def lake_waters():
    original = sh.MultiPolygon([sh.Polygon(p[0], p[1:]) for p in data["water"]])
    return original.union(shape(ref["osm_relation_2308774_xy"]))


def ping(x, n):
    a = math.radians(41)
    return (-14.1+x*math.cos(a)-n*math.sin(a), 866+x*math.sin(a)+n*math.cos(a))


def court(x0, n0, x1, n1):
    return translate(rotate(sh.box(x0, n0, x1, n1), 41, origin=(0, 0)), -14.1, 866)


def around_trunks(line, trunks, nav):
    # Guide lines are drawn through the middle of the path. Where a tree is
    # exactly on that line, draw a small turn within the existing corridor.
    for index in trunks.query(line,predicate="intersects"):
        tree = trunks.geometries[index]
        d = line.project(tree.centroid)
        if d<1.6 or d>line.length-1.6:
            continue
        before,after = substring(line,0,d-1.55),substring(line,d+1.55,line.length)
        a,b = np.array(before.coords[-1]),np.array(after.coords[0])
        dx,dy=(b-a)/np.linalg.norm(b-a)
        center=np.array(line.interpolate(d).coords[0])
        for offset in (.92,-.92):
            point=center+offset*np.array([-dy,dx])
            if nav.covers(sh.LineString([a,point,b])):
                line=sh.LineString([*before.coords,point,*after.coords])
                break
    return line


def select_walks():
    # Eight archived pedestrian itineraries. Skip the duplicate Pinghu return
    # leg along Bai Causeway and both ferries. Heights in data.routes are labels.
    routes = data["routes"]
    paths = []
    widths = []
    def route(line, half_width):
        l = sh.LineString([q[:2] for q in line]).simplify(.018)
        paths.append(l)
        widths.append(half_width)
    route(routes["duan"][0], 3.15)
    route(routes["duan"][1], 1.65)
    route(routes["ping"][0], 1.70)
    route(data["su"], 2.62)
    route(routes["su"][0][-3:], 1.25)
    route(routes["lei"][0], 1.6)
    route(routes["lei"][1], 1.6)

    # The following short links use model space. They are not surveyed streets.
    route([data["su"][0], (-864, 997), (-791, 1008), (-708, 1015),
           (-637, 1022), (-611.871, 1035.072)], 1.5)
    # Southern embankment overlooks the three stone pagodas. The old and
    # corrected Xiao Ying Zhou shoreline coincide here. Keep away from inner lakes.
    route([(-101,-479),(-101,-491),(-89,-504),(-47,-522),(-15,-535),(-5,-536),
           (60,-564),(84,-568),(114,-570),(141,-577),(163,-568)], 2.15)
    route([(-15,-535),(-15,-537.4)], .82)
    # Pinghu's east corridor avoids the solid ground-floor wall of Yushulou.
    route([ping(x,y) for x,y in [(0,17.78),(2.15,17.78),(2.6,18.75),
           (11.45,18.75),(11.45,7.0),(11.76,5.15),(11.76,2.0),
           (0,2.0),(-11.9,2.0)]], .84)
    route([ping(0,34),ping(0,17.78)], .92)
    route([ping(0,-1.1),ping(0,6.68)], 1.30)
    # The terrain mesh stops several metres below the first stair. Do not bridge
    # this discontinuity or allow a step into the solid side of the podium.
    route([(478.,-1325.), (480.56,-1276.5)], 1.6)
    route([(475,-1325),(489.3,-1325)], 1.35)
    route([(487.6,-1325.),(490.16,-1276.5)], 1.6)

    areas = [l.buffer(r, quad_segs=4) for l, r in zip(paths, widths)]
    water = lake_waters()
    # A corridor over open water is valid only above one of the physical decks.
    bridges = []
    for name,x,n,az,L,W,slot in data["bridges"]:
        a = math.radians(az)
        axis = sh.LineString([(x+s*math.cos(a), n+s*math.sin(a)) for s in (-L, L)])
        bridges.append(axis.buffer(min(3.2,W-.7),cap_style="flat"))
    bridges.extend([sh.LineString(data["bai"]).buffer(3.22), sh.LineString(data["su"]).buffer(2.69)])
    yard = sh.union_all([court(-13, .75, 13, 4.25),court(-4.2,-1.15,4.2,7.85),
                         court(10.9,2,13.25,19.23),court(-1,17.54,13.25,19.23),
                         court(-1,17.54,1,33.5)])
    areas.extend([yard, sh.Point(-15,-535).buffer(2.45)])
    nav = sh.union_all(areas).difference(water.buffer(.55).difference(sh.union_all(bridges+[yard])))
    # Explicitly shield the Yushulou walls, planted tree wells, rail and gate posts.
    blocked = [court(-8.81, 6.87, 8.81, 17.52),court(-13,-1.,-4.22,.7),court(4.22,-1.,13,.7),
               court(-16.6,18.06,-1.05,21.58),court(1.05,18.06,1.92,32.89),
               court(-1.92,18.06,-1.05,32.89),court(1.83,19.26,16.7,32.93),
               court(2.70,17.1,7.7,18.14),court(10.49,3.46,11.56,4.47),
               court(11.92,2.47,13.56,5.35),court(-13.56,2.47,-11.01,5.35),
               court(11.95,13.5,13.62,15.1),court(-30.2,19.2,-23,28.3)]
    blocked.extend(court(s*7-.86,3.28,s*7+.86,6.2) for s in [-1,1])
    blocked.extend(sh.Point(*ping(s*9,5)).buffer(1.7) for s in [-1,1])
    for key,geom,tags in read(ROOT/"data/processed/buildings_xy.json"):
        g = shape(geom)
        if g.intersects(nav.envelope) and not g.intersects(court(-18,-3,20,34)):
            blocked.append(g.buffer(.55,quad_segs=3))
    # The close-up trees replace low-poly crowns. Their roots are specified
    # in Three.js space, where z points south. Leave room for the walker.
    trunks = sh.STRtree([sh.Point(x,-z).buffer(.27+.215*scale, quad_segs=6)
                         for x,_,z,_,scale,_ in read(GUIDE/"craft/garden.json")])
    blocked.extend(trunks.geometries)
    avoid = sh.STRtree(roots+blocked)
    obstacles = sh.union_all(avoid.geometries[avoid.query(nav,predicate="intersects")])
    nav = nav.difference(obstacles)
    visible = tree.geometries[tree.query(nav, predicate="intersects")]
    floor = sh.union_all(visible, grid_size=.001)
    # Close millimetre seams between separately exported pieces of paving,
    # before reducing the support polygon to keep the walker inside its edge.
    floor = floor.buffer(.002, quad_segs=2).buffer(-.002, quad_segs=2)
    nav = nav.intersection(floor.buffer(-.016, quad_segs=3))
    nav = sh.union_all([p for p in sh.get_parts(nav) if p.area>18]).simplify(.008)
    print("walkable components", [(round(p.area),tuple(round(v) for v in p.bounds)) for p in sh.get_parts(nav)])
    walks = []
    for line in paths:
        line = around_trunks(line,trunks,nav)
        for part in sh.get_parts(line.intersection(nav)):
            if part.length>1:
                walks.append(np.array(part.segmentize(5).coords))
    return nav, walks


def refine(positions, mesh):
    # At a wide intersection a triangle can span both a ramp and the flat
    # path beside it. Subdivide its shared edges to follow the GLB profile.
    edges = np.unique(np.sort(mesh[:,[[0,1],[1,2],[2,0]]].reshape(-1,2)),axis=0)
    a, b = positions[edges].transpose(1,0,2)
    mid = (a+b)*.5
    levels = heights(mid[:,:2])
    # Deliberately average the individual treads into a walkable incline.
    stairs = (mid[:,0]>474)&(mid[:,0]<493)&(mid[:,1]>-1328)&(mid[:,1]<-1273)
    split = (np.linalg.norm(a-b,axis=1)>.65)&(np.abs(levels-mid[:,2])>.024)&~stairs
    mid[:,2] = levels
    lookup = {tuple(edge):len(positions)+i for i,edge in enumerate(edges[split])}
    result = []
    def split_face(a,b,c):
        for x,y,z in ((a,b,c),(b,c,a),(c,a,b)):
            k = lookup.get((min(x,y),max(x,y)))
            if k is not None:
                split_face(x,k,z)
                split_face(k,y,z)
                return
        result.append((a,b,c))
    for f in mesh:
        split_face(*f)
    return np.concatenate([positions,mid[split]]),np.array(result)


def bake():
    nav,lines = select_walks()
    # Split the boundary into short facets before constrained triangulation.
    # Ground at each shared vertex is single-valued even at route intersections.
    shapes = sh.get_parts(sh.constrained_delaunay_triangles(nav.segmentize(1.35)))
    points = sh.get_coordinates(shapes).reshape(-1,4,2)[:,:3]
    xy, indices = np.unique(points.reshape(-1,2).round(4),axis=0,return_inverse=True)
    positions=np.column_stack([xy,heights(xy)])
    mesh=indices.reshape(-1,3)
    face=positions[mesh]
    v=np.cross(face[:,1]-face[:,0],face[:,2]-face[:,0])
    mesh=mesh[np.abs(v[:,2])>1e-6]
    for _ in range(3):
        positions,mesh=refine(positions,mesh)
    axis=[np.column_stack([line,heights(line)]).round(3).tolist() for line in lines]
    obj = dict(vertices=positions.round(4).ravel().tolist(),indices=mesh.ravel().tolist(),lines=axis)
    print("walkable area", round(nav.area), "vertices", len(positions), "triangles", len(mesh), "lines",len(lines))
    DEST.parent.mkdir(parents=True,exist_ok=True)
    DEST.write_text("// Generated by scripts/build_paths.py. © OpenStreetMap contributors, ODbL.\n"
                    "export default "+json.dumps(obj, separators=(',',':'))+";\n")


if __name__ == "__main__":
    bake()
