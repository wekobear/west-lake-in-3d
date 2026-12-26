"""Build metric walk-through assets from local, aligned sources. No web calls.
Run after align_westlake.py with Python, requirements-geo.txt, and bsdtar.
The GLB uses (east, height above lake level, -north). Raster arrays point south.
"""
import csv, hashlib, io, json, shutil, struct, subprocess, zipfile
from collections import Counter
from pathlib import Path

import numpy as np
import pyproj
import rasterio as rio
import shapely as sh
from PIL import Image
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'data/raw'
PROC = ROOT / 'data/processed'
GUIDE = ROOT / 'guide'
OUT = GUIDE / 'geo'
TMP = ROOT / 'scratch/roam/geo/tmp'
for path in (OUT, TMP):
    path.mkdir(parents=True, exist_ok=True)
def read(path):
    return json.loads(path.read_text())
def save(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(',', ':')))
def write(name, values):
    arr = np.asarray(values, dtype='<f4')
    assert np.isfinite(arr).all(), name
    arr.tofile(OUT / name)

ref = read(ROOT / 'data/alignment/r63_reference.json')
data = read(GUIDE / 'data.json')
cx, cy = ref['crs']['origin_lonlat']
mx, my = ref['crs']['metres_per_degree']
info = {'crs':ref['crs'], 'sources':[]}
with (RAW / '下载清单.csv').open(encoding='utf-8-sig') as f:
    for item in csv.DictReader(f):
        p = RAW / item['相对路径']
        assert p.stat().st_size == int(item['字节数'])
        with p.open('rb') as src:
            assert hashlib.file_digest(src, 'sha256').hexdigest() == item['SHA256'], p
        info['sources'].append([item['编号'], item['数据源'], p.name, item['SHA256']])
assert len(info['sources']) == 18
print('Verified 18 inputs')
rng = np.random.default_rng(6212)
sky = dict(np.load(PROC / 'skyline_10m.npz'))
canopy = dict(np.load(PROC / 'core_canopy_1m.npz'))
def sample(arr, x, n, grid=sky, order=1, fill=0):
    a, _, b, _, d, e = grid['affine']
    return map_coordinates(arr, [(n-e)/d-.5, (x-b)/a-.5], order=order, mode='constant', cval=fill)

# New water relative to the reference lake, leaving unrelated ponds intact.
water = sh.geometry.shape(ref['osm_relation_2308774_xy'])
lost = sh.geometry.shape(ref['water_removed_xy'])
gain = sh.geometry.shape(ref['water_added_xy'])
save('shore.json', {'loss':sh.geometry.mapping(lost)['coordinates'],
                   'gain':sh.geometry.mapping(gain)['coordinates'],
                   'lake':ref['osm_relation_2308774_xy']['coordinates']})
info['shore'] = {'lost_m2':round(lost.area,2),'gained_m2':round(gain.area,2)}
basin = sh.union_all([sh.Polygon(p[0],p[1:]).buffer(0) for p in data['water']])
avoid = sh.union_all([sh.LineString([p[:2] for p in data[key]]).buffer(18) for key in ('bai','su')]+
                     [sh.LineString([p[:2] for p in line]).buffer(5) for lines in data['routes'].values() for line in lines if len(line)>1])
for poly in (basin,water,avoid):
    sh.prepare(poly)
# Preserve designed shore, bridges and stairs. The aligned GLO-30 already
# has 7.5 m removed. Only raise the distant ridges toward DSM, with headroom
# for actual crowns. The order of the arrays matches each GLB primitive.
buf = (GUIDE/'lake.glb').read_bytes()
jl = struct.unpack_from('<I',buf,12)[0]
glb = json.loads(buf[20:20+jl])
idx = next(o['mesh'] for o in glb['nodes'] if o.get('name')=='湖盆 · 山脊 / 30 m DSM')
parts=[]
for p in glb['meshes'][idx]['primitives']:
    a=glb['accessors'][p['attributes']['POSITION']]
    view=glb['bufferViews'][a['bufferView']]
    off=28+jl+view.get('byteOffset',0)+a.get('byteOffset',0)
    parts.append(np.frombuffer(buf,'<f4',a['count']*3,off).reshape(-1,3))
east, old, south = np.concatenate(parts).T
north=-south
target=sample(sky['dsm_z'],east,north)
chm10=np.nan_to_num(sky['chm'])
weight=np.clip((old-17)/52,0,1)
weight[sh.contains_xy(avoid,east,north) | ((east-483)**2+(north+1233)**2<210**2)]=0
delta=weight*np.clip((target-old-.36*sample(chm10,east,north))*.86,-6,32)
write('ridge.bin',delta)
info['ridge']={'counts':list(map(len,parts)), 'changed_05m':int((np.abs(delta)>.5).sum()),'range':[round(float(v),2) for v in (delta.min(),delta.max())]}
# Interpolate a height field from the *displayed* triangles' vertices; use
# shoreline geometry separately because unconstrained interpolation spans holes.
pts, ids=np.unique(np.stack([east,north],axis=1),axis=0,return_index=True)
terrain=LinearNDInterpolator(pts,(old+delta)[ids],fill_value=0)
X,N=np.meshgrid(np.arange(-3000,3001,5),np.arange(2800,-2801,-5))
ground=terrain(X,N)
wet=sh.contains_xy(basin,X,N)|sh.contains_xy(water,X,N)
ground[wet]=0
info['flight']={'corner':[-3000,2800],'step':5,'size':[ground.shape[1],ground.shape[0]]}
print('Terrain',info['ridge'])

# Hznu imagery is reduced to brightness / wall tones and annotated window
# areas. Neither photos nor image annotations are included in the runtime.
def unzip(archive, member, target):
    with zipfile.ZipFile(archive) as z:
        entry=z.getinfo(member)
        if not target.exists() or target.stat().st_size!=entry.file_size:
            with z.open(entry) as f,target.open('wb') as out:
                shutil.copyfileobj(f,out)
hz=RAW/'hznu/k387xkyc5f-1.zip'
inner=TMP/'hznu_inner.zip'
with zipfile.ZipFile(hz) as z:
    member=next(s for s in z.namelist() if 'perspective' in s and s.endswith('.zip'))
unzip(hz,member,inner)
walls=[]; ratios=[]
with zipfile.ZipFile(inner) as z:
    for jpg in [s for s in z.namelist() if s.endswith('.jpg')][::19]:
        with Image.open(io.BytesIO(z.read(jpg))) as im:
            im.thumbnail((120,120))
            rgb=np.asarray(im.convert('RGB'))/255
        lum=rgb.mean(2)
        valid=(rgb.max(2)-rgb.min(2)<.24)&(lum>.4)&(lum<.91)
        if valid.sum()>70:
            walls.append(np.round(np.percentile(rgb[valid],69,axis=0),3).tolist())
        marks=json.loads(z.read(jpg[:-4]+'.json'))
        area=Counter()
        for obj in marks['shapes']:
            xy=obj['points']
            if len(xy)>=3:
                area[obj['label']]+=sh.Polygon(xy).area
            elif len(xy)==2:
                area[obj['label']]+=abs((xy[0][0]-xy[1][0])*(xy[0][1]-xy[1][1]))
        if area['building']>0 and 0<area['window']<area['building']:
            ratios.append(area['window']/area['building'])
assert len(ratios)>2 and walls
info['facades']={'samples':len(walls),'annotated':len(ratios),'windows':round(float(np.median(ratios)),3),'walls':walls}

# GloBFP shapefile record header (8 bytes), type (4), bounding box (32).
# Use footprint centres, only for local height support near a Zhejiang OSM
# building. The DBF and SHX arrays stay mapped on disk.
for ext in ['dbf','shx','shp']:
    dst=TMP/('zhejiang.'+ext)
    if not dst.exists():
        with dst.open('wb') as f:
            subprocess.run(['bsdtar','-xOf',RAW/'globfp/China_5.rar','China_5/'+dst.name],stdout=f,check=True)
dbf=np.memmap(TMP/'zhejiang.dbf',mode='r',dtype='u1')
shp=np.memmap(TMP/'zhejiang.shp',mode='r',dtype='u1')
shx=np.memmap(TMP/'zhejiang.shx',mode='r',dtype='>u4',offset=100).reshape(-1,2)
num,hdr,sz=struct.unpack_from('<IHH',dbf,4)
assert len(shx)==num
offset=1
for p in range(32,hdr-1,32):
    width=int(dbf[p+16])
    if bytes(dbf[p:p+11]).rstrip(b'\0').lower()==b'height':break
    offset+=width
else:raise ValueError('No height in DBF')
hv=np.ndarray((num,),dtype='S'+str(width),buffer=dbf,offset=hdr+offset,strides=(sz,))
boxes=np.ndarray((len(shp)-32,),dtype='<f8',buffer=shp,strides=(1,))
records=[]
for j in range(0,num,150000):
    sl=shx[j:j+150000];sel=np.where(sl[:,1]>=22)[0]
    pos=sl[sel,0].astype('int64')*2+12
    xx=((boxes[pos]+boxes[pos+16])*.5-cx)*mx
    nn=((boxes[pos+8]+boxes[pos+24])*.5-cy)*my
    ok=(xx>-3400)&(xx<6000)&(abs(nn)<4100)
    records.extend((x,n,float(h)) for x,n,h in zip(xx[ok],nn[ok],hv[sel[ok]+j]) if h.strip() and h.strip()[:1].isdigit())
fp=np.array(records)
fp=fp[(fp[:,2]>=2.5)&(fp[:,2]<=300)]
assert len(fp)>1000
heights=cKDTree(fp[:,:2])
east_db={a['id']:a for a in read(PROC/'east.json')}
feat=read(PROC/'buildings_xy.json')
# Keep shore landmarks free, including the old hand-built garden courtyards.
reserved=sh.union_all([basin.buffer(5),water.buffer(5),avoid,
           sh.Point(483,-1233).buffer(43),sh.Point(-34,895).buffer(76),
           sh.Point(164,-336).buffer(64)])
sh.prepare(reserved)
build=[]
for code,geom,tags in feat:
    item=sh.geometry.shape(geom)
    if not item.is_valid:item=item.buffer(0)
    for poly in sh.get_parts(item):
        if poly.geom_type!='Polygon' or poly.area<54:continue
        x,n=poly.centroid.coords[0]
        if not (-2950<x<4900 and abs(n)<3200):continue
        if sh.intersects(reserved,poly):continue
        if sh.get_num_coordinates(poly)>55 and poly.area>40000:continue
        build.append((code,poly.simplify(1.15),tags,x,n))
xy=np.array([[b[3],b[4]] for b in build])
xx,nn=xy.T
dist,match=heights.query(xy)
cnbh=sample(sky['cnbh'],xx,nn,order=0,fill=np.nan)
bases=terrain(xx,nn)
with rio.open(next((RAW/'ghsl').glob('*.tif'))) as ghs:
    trans=pyproj.Transformer.from_crs(4326,ghs.crs,always_xy=True)
    xy_m=np.column_stack(trans.transform(cx+xx/mx,cy+nn/my))
    urban=np.array(list(ghs.sample(xy_m)))[:,0]
counts=Counter();blocks=[];kept=[];garden_roofs=0
for i,(code,p,tags,x,n) in enumerate(build):
    sample0=east_db.get(code,{}).get('sample',{})
    ch=sample0.get('median') if sample0.get('usable') else cnbh[i]
    gh=urban[i];near=dist[i]<min(25,4+.37*np.sqrt(p.area))
    h0=fp[match[i],2]
    try:
        explicit=float(tags.get('height','').replace('m','').strip())
    except ValueError:
        try:explicit=float(tags.get('building:levels',''))*3.15
        except ValueError:explicit=0
    if 3<=explicit<=230:
        h=explicit;src='osm'
    elif near:
        h=h0 if not np.isfinite(ch) else .76*h0+.24*ch
        src='globfp'
    elif np.isfinite(ch) and ch>2:
        h=ch;src='cnbh'
    elif 3<gh<150:
        h=gh;src='ghsl'
    else:
        h=6.6;src='prior'
    if gh>3 and src in ('globfp','cnbh') and h<60:h=.92*h+.08*gh
    h=min(210.,max(3.2,h))
    base=max(.42,bases[i])
    # DSM measures roof and canopy returns. Limit the second application of
    # height on the built lowland. Skirts extend into slopes.
    # The hill/tourist precinct is not the east-bank high-rise district.
    # For untagged garden buildings, roof heights are a visual approximation.
    scenic = x < 1030 and abs(n)<2450 or (x < 1470 and -2380<n<-1140)
    if scenic:
        if src!='osm':
            h=min(h,5.45+min(7.6,np.sqrt(p.area)*.126))
        garden_roofs+=1
    elif x>1000 and base<48:base=min(6,base)
    if p.area<135 and h<8 and abs(x)>3200:continue
    ring=np.round(np.array(p.exterior.coords)[:-1],2)
    if len(ring)<3:continue
    blocks.append([round(float(base),2),round(float(h),2),ring.ravel().tolist(),int(scenic)])
    counts[src]+=1;kept.append(p)
    c0,r0=round((x+3000)/5),round((2800-n)/5)
    radius=int(np.hypot(p.bounds[2]-p.bounds[0],p.bounds[3]-p.bounds[1])/10)+1
    if 0<=c0<ground.shape[1] and 0<=r0<ground.shape[0]:
        box=ground[max(r0-radius,0):r0+radius+1,max(c0-radius,0):c0+radius+1]
        np.maximum(box,base+h+2,out=box)
save('city.json',blocks)
info['city']={'count':len(blocks),'garden_estimates':garden_roofs,'support':counts,'zhejiang_local_samples':len(fp),'ghsl_samples':int((urban>3).sum())}
print('City',info['city'])
# Exact 1 m masks sampled in their own grid. CHMv2 is metres; 255 means
# missing. Urban green space in the Hangzhou GeoTIFF is 255, background 0.
ugs=TMP/'hangzhou.tif'
unzip(RAW/'ugs/UGS-1m.zip','UGS-1m/hangzhou.tif',ugs)
with rio.open(ugs) as src:
    w=rio.windows.from_bounds(120.101,30.212,120.179,30.278,src.transform).round_offsets().round_lengths()
    mask=src.read(1,window=w)
    mat=src.window_transform(w)
def green(x,n):
    col=np.floor((cx+x/mx-mat.c)/mat.a).astype('int32')
    row=np.floor((cy+n/my-mat.f)/mat.e).astype('int32')
    return mask[np.clip(row,0,mask.shape[0]-1),np.clip(col,0,mask.shape[1]-1)]>0
x,n=np.meshgrid(np.arange(-2910,2910,10.),np.arange(-2580,2600,10.))
x=x.ravel()+rng.uniform(-3,3,x.size);n=n.ravel()+rng.uniform(-3,3,n.size)
h=sample(canopy['chm'],x,n,canopy,order=0,fill=255).astype(float)
ug=green(x,n);valid=(h>=4)&(h<40)
can=(valid|(ug&(h<4)))&~sh.intersects_xy(reserved,x,n)
can &= ~(((x-482)**2<18**2)&(n<-1200)&(n>-1335))
x,n,h,ug,valid=[v[can] for v in [x,n,h,ug,valid]]
xy=np.column_stack([x,n])
conflict=np.zeros(len(x),bool)
conflict[sh.STRtree(kept).query(sh.points(xy),predicate='dwithin',distance=3.2)[0]]=True
garden=np.array(read(GUIDE/'craft/garden.json'))
d=cKDTree(np.stack([garden[:,0],-garden[:,2]],axis=1)).query(xy)[0]
coast=sh.distance(sh.points(xy),basin)
score=rng.random(len(x))*(1+2*ug+2*valid+9*np.exp(-coast/158)+16*np.exp(-np.hypot(x-483,n+1233)/230))
score[conflict|(d<7)]=-1
keep=np.argsort(-score)[:27500]
keep=keep[score[keep]>0]
x,n,h,ug,valid=[v[keep] for v in [x,n,h,ug,valid]]
z0=np.maximum(.43,terrain(x,n))
h=np.where(valid,h,rng.uniform(3.4,6.2,len(h)))
h=np.clip(h*np.where(z0>28,.66,.92),3.1,20)
r=h*rng.uniform(.28,.57,len(x))
write('canopy.bin',np.stack([x,z0-.42,-n,h,r,rng.random(len(x))],axis=1))
info['canopy']={'total':len(x),'chm':int(valid.sum()),'ugs':int(ug.sum())}
print('Grove',info['canopy'])
rows=np.clip(np.rint((2800-n)/5).astype(int),0,len(ground)-1)
cols=np.clip(np.rint((x+3000)/5).astype(int),0,ground.shape[1]-1)
np.maximum.at(ground,(rows,cols),z0+h)
from scipy.ndimage import maximum_filter
guard=maximum_filter(ground,5)
write('flight.bin',np.maximum(guard,gaussian_filter(guard,2.5)))
# Project a continuous terrain reflectance field onto the displaced basin.
# Keep tree and city geometry distinct from Sentinel's 10 m colour signal.
rgb=np.stack([sky[k] for k in ('B04','B03','B02')],-1).astype('float32')
cloud=np.isin(sky['SCL'],[3,8,9,10])
rgb[cloud]=[700,920,770]
rgb=np.clip(rgb/2350,.02,1)**.62
wc=sky['wc']
forest=np.clip((wc==10)*.65+chm10*.052,0,1)
forest=np.where(wc==80,.32,forest)
light=np.clip(np.mean(rgb,axis=2),.22,.96)
shade=np.stack([.46-.2*forest,.54-.11*forest,.35-.13*forest],-1)
mixed=shade*(.65+.52*light[...,None])+.10*(rgb-.5)
urban_mask=(wc==50)&(chm10<2)
mixed[urban_mask]=np.array([.43,.437,.39])+.24*(rgb[urban_mask]-.5)
Image.fromarray((255*np.clip(mixed,.06,.91)).astype('uint8')).save(OUT/'forest.png')
info['texture']={'corner':[float(sky['affine'][2]),float(sky['affine'][5])],'width':wc.shape[1]*10,'height':wc.shape[0]*10,'scl_masked':int(cloud.sum())}
# Low-resolution OAM sources are reference only. Preserve even duplicate
# hashes in the inventory without double-weighting any observation.
oam={}
for name in (RAW/'oam').glob('*.tif'):
    with rio.open(name) as ds:
        a=ds.read(1,masked=True,out_shape=(128,128))
        key=next(rec[3] for rec in info['sources'] if rec[2]==name.name)
        oam[key]=dict(band1=round(float(a.mean()),2),crs=str(ds.crs),pixel=[round(float(c),5) for c in ds.res])
info['oam_check']=oam
info['files']={p.name:[p.stat().st_size,hashlib.sha256(p.read_bytes()).hexdigest()] for p in OUT.iterdir() if p.name not in ['geo.json','.DS_Store']}
save('geo.json',info)
print('Completed',info['shore'],info['facades']['windows'])
