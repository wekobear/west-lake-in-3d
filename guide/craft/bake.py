"""Bake the guide's R62 placement transforms and the corresponding packed crown LODs.

Run with the same Python environment as scripts/align_westlake.py. Work in
Three coordinates (x, height, -north). The infill pass is limited to the
unmodelled intervals of the Su causeway and tests both land and road clearance.
"""
from pathlib import Path
import json, struct
import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import Point, LineString, Polygon
from shapely.ops import unary_union

root = Path(__file__).resolve().parent.parent
layout = json.loads((root/'data.json').read_text())
models = json.loads((root/'detail/models.json').read_text())
trs = np.fromfile(root/'detail/matrices.bin', dtype='<f4').reshape(-1,16)
blob = (root/'lake.glb').read_bytes()
length, = struct.unpack_from('<I', blob, 12)
glb = json.loads(blob[20:20+length])
crowns = next(node for node in glb['nodes'] if node['name']=='同位树冠')
prim = glb['meshes'][crowns['mesh']]['primitives']
stem = next(p for p in prim if glb['materials'][p['material']]['name']=='树干')
a = glb['accessors'][stem['attributes']['POSITION']]
v = glb['bufferViews'][a['bufferView']]
points = np.ndarray((a['count'],3),'<f4',buffer=blob,offset=28+length+v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',12),4))
# The R47 proxy is two 5-sided rings, at local heights -.26 and 3.70.
rings = points.reshape(-1,10,3)
axis = (rings[:,5:].mean(1)-rings[:,:5].mean(1))/3.96
roots = rings[:,:5].mean(1)+axis*.26
which = [(i,at) for i,_,_,at,n,*_ in models['items'] if n==1 and (143<=i<=177 or 304<=i<=308 or 5<=i<=25)]
dist,idx = cKDTree(trs[[r[1] for r in which],12:15]).query(roots)
trees = []
rng = np.random.default_rng(20261226)
aliases = {'willow':[143,145,147], 'peach':[144,146], 'camphor':[161,159]}
for p,dy,d,j in zip(roots,axis,dist,idx):
    i,at = which[j]
    name = models['src'][str(i)]['n']
    kinds = next((ids for k,ids in aliases.items() if k in name),[161,159])
    if i not in kinds: i = int(rng.choice(kinds))
    yaw = np.arctan2(-trs[at,2],trs[at,0])
    trees.append([*p.astype(float),i,float(np.linalg.norm(dy)),float(yaw)])
assert np.sum(dist<.02)>=len(roots)-2
lake = unary_union([Polygon(poly[0],poly[1:]).buffer(0) for poly in layout['water']])
road = LineString(layout['su'])
lookup = cKDTree(roots[:,[0,2]])
new = []
for sign in (-1,1):
    s = 150 + rng.uniform(0,10)
    while s<road.length-65:
        p = road.interpolate(s)
        if all(Point(x,y).distance(p)>half+6 for name,x,y,angle,half,*_ in layout['bridges']):
            a,b=road.interpolate(s-1),road.interpolate(s+1)
            r=sign*rng.uniform(4.8,8.5)/a.distance(b)
            pt=Point(p.x-r*(b.y-a.y),p.y+r*(b.x-a.x))
            if road.distance(pt)>4.7 and lake.distance(pt)>.9 and lookup.query([pt.x,-pt.y])[0]>5.2:
                i=int(rng.choice([143,145,147,146,161]))
                new.append([pt.x,.485,-pt.y,i,rng.uniform(.8,1.18),rng.uniform(-3.14,3.14)])
        s+=rng.uniform(9,16)
print('Original roots',len(trees),'identified within 2 cm',sum(dist<.02),'Su new',len(new))
out = root/'craft'
(out/'garden.json').write_text(json.dumps([[round(v,4) for v in row] for row in trees+new],separators=(',',':')))
bank=(root/'crowns.bin').read_bytes()
offset=0
ids={tree[3] for tree in trees+new}
with (out/'canopy.bin').open('wb') as dst:
    while offset<len(bank):
        i,level,n,scale=struct.unpack_from('<3If',bank,offset)
        end=offset+16+10*n
        if i in ids:dst.write(bank[offset:end])
        offset=end
print('prototypes',ids,'payload', (out/'canopy.bin').stat().st_size)

# Keep the water-side planting above the retaining wall. The original stone
# promenade itself occasionally overhangs the water polygon by a few cm.
bai = LineString(layout['bai'])
grasses = []
for lo,hi in [(168,442),(582,981)]:
    for side in (-1,1):
        s = lo
        while s<hi:
            p,a,b = bai.interpolate(s),bai.interpolate(s-.1),bai.interpolate(s+.1)
            r = side*rng.uniform(15.12,15.58)/a.distance(b)
            q = Point(p.x-r*(b.y-a.y),p.y+r*(b.x-a.x))
            if lake.distance(q)>.23:
                grasses.append([round(q.x,3),round(-q.y,3)])
            s+=rng.uniform(.29,1.64)
print('Bankside grasses',len(grasses))

# Southern bank of Xiaoyingzhou. Sample the mapped dry side of the shoreline.
island = []
for _ in range(1050):
    x,z = rng.uniform(-66,3),rng.uniform(517,544)
    if z<.307*x+539: continue
    d = lake.distance(Point(x,-z))
    if .16<d<1.46:
        island.append([round(x,3),round(z,3)])
(out/'sedges.json').write_text(json.dumps(grasses+island,separators=(',',':')))
print('Island grasses',len(island))
