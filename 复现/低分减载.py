"""Camera-wide, horizontal only safety margin. Volatile render job, never save."""
import bpy,numpy as np,sys,os,time,collections
start=time.perf_counter()
s=bpy.context.scene
args=sys.argv[sys.argv.index('--')+1:]
assert int(args[1])<=1000, 'Only use this pass for low-resolution previews.'
first,last=map(int,args[3:5])
f0,f1=next((lo,hi) for lo,hi in [(1,288),(289,432),(433,504),(505,648),(649,840),(841,1032),(1033,1188),(1189,1440)] if lo<=first<=last<=hi)
if os.getenv("SHOT"):
 name=os.environ["SHOT"]
 assert name in ["G1","G2","G3","G4"]
 s.timeline_markers.clear()
 s.camera=bpy.data.objects[name]
 # Rebind exposure on a disposable render copy, preserving the day, world and physics.
 s.animation_data_clear()
 s.view_settings.exposure=s.objects[name].get('EV',1.9)
 f0,f1=1,49
if 289<=first<=last<=432:
 # No part of the broader camera path outside this proof is needed. Retain start/end shutter coverage.
 f0=max(f0,first-2);f1=min(f1,last+2);os.environ.setdefault('GUARD','54')
v=[]
for f in np.linspace(f0,f1,7).round().astype(int):
 s.frame_set(int(f))
 c=s.camera
 assert c.data.type=='PERSP'
 m=np.array(c.matrix_world.inverted())
 h=max(abs(a.x/a.z) for a in c.data.view_frame(scene=s))*1.38
 v.append([ m[2], m[0]+h*m[2],-m[0]+h*m[2] ])
s.frame_set(first)
obs=[o for o in s.objects if o.type=='MESH' and not o.hide_render and not (o.parent and o.parent.instance_type in {'VERTS','FACES'}) and o.data.vertices and not o.data.name.startswith(('湖盆','西湖  |','环湖驳岸'))]
# Transform all 8 corners, including parent and object transforms. Keep local extras for shade, wake and indirect bounces.
boxes=np.array([o.bound_box[:] for o in obs])
mat=np.array([o.matrix_world[:] for o in obs])
p=boxes@mat[:,:3,:3].transpose(0,2,1)+mat[:,None,:3,3]
hide=np.ones(len(obs),dtype=bool);guard=int(os.getenv('GUARD','112'))
for plane in np.asarray(v):
 d=p@plane[:,:3].T + plane[:,3]
 hide &= (d.min(axis=1)>guard).any(axis=1)
groups=collections.Counter();n=0
for o,skip in zip(obs,hide):
 if not skip:continue
 o.hide_render=True
 groups[o.users_collection[0].name[:3]]+=1
 if o.instance_type=='VERTS':n+=len(o.data.vertices)
print('EXPERIMENT',f0,f1,len(obs),int(hide.sum()),n,groups,round(time.perf_counter()-start,3),flush=True)
pts=left=0
for o in obs:
 if o.hide_render or o.instance_type!='VERTS' or o.data.users>1 or len(o.data.polygons) or len(o.data.edges):continue
 mesh=o.data
 xyz=np.empty(len(mesh.vertices)*3,dtype='f')
 mesh.vertices.foreach_get('co',xyz);xyz=xyz.reshape(-1,3)
 mm=np.array(o.matrix_world)
 world=xyz@mm[:3,:3].T+mm[:3,3]
 keep=np.zeros(len(world),dtype=bool)
 for plane in np.array(v):
  keep |= ((world@plane[:,:3].T+plane[:,3])<(guard+42)).all(axis=1)
 pts+=len(xyz);left+=keep.sum()
 if keep.all():continue
 if not keep.any():o.hide_render=True;continue
 mesh.clear_geometry();mesh.from_pydata(xyz[keep].tolist(),[],[]);mesh.update()
print('FOREST',pts,left,round(time.perf_counter()-start,3),flush=True)

"""Free unreferenced, already excluded geometry on volatile render copies. Never called on the deliverable."""
dropped={}
for obj,excluded in zip(obs,hide):
 if not excluded or not obj.hide_render or obj.instance_type!='NONE':continue
 geo=obj.data
 if not geo or geo.users!=1 or not geo.polygons or geo.shape_keys is not None or len(geo.vertices)<300:continue
 dropped[obj.name]=(obj,geo,len(geo.vertices),len(geo.polygons))
if dropped:
 stub=bpy.data.meshes.new('未进画面 · 临时空数据')
 for obj,me,_,_ in dropped.values():obj.data=stub
 obsolete=[q[1] for q in dropped.values() if q[1].users==0]
 print('RAM',len(dropped),len(obsolete),sum(q[2] for q in dropped.values()),sum(q[3] for q in dropped.values()),flush=True)
 bpy.data.batch_remove(ids=obsolete)
 del dropped,obsolete
s.render.threads_mode='FIXED';s.render.threads=5

# The white causeway sightline covers almost the entire forest in the south.
# Use shared low canopy meshes in the far field, with the same root locations.
if first==289 and last==432:
 eye=np.array(s.camera.matrix_world.translation)
 cloud=[bpy.data.meshes.get('湖山 · 疏冠 %02d'%i) for i in range(12)]
 assert all(cloud)
 stats=collections.Counter()
 for j,ob in enumerate(obs):
  if ob.hide_render:continue
  group=ob.users_collection[0].name.split(' ')[0]
  loc=np.array(ob.matrix_world.translation)
  distance=np.linalg.norm(loc-eye)
  if ob.instance_type=='VERTS':
   me=ob.data
   if me.users>1 or me.edges or me.polygons:continue
   xyz=np.empty((len(me.vertices),3),dtype='f');me.vertices.foreach_get('co',xyz.ravel())
   mm=np.array(ob.matrix_world)
   dist=np.linalg.norm(xyz@mm[:3,:3].T+mm[:3,3]-eye,axis=1)
   keep=(dist<620)|((dist<1800)&(np.arange(len(dist))%2==0))|(np.arange(len(dist))%4==0)
   stats['far points']+=int((~keep).sum())
   if not keep.all():
    me.clear_geometry();me.from_pydata(xyz[keep].tolist(),[],[]);me.update()
   for child in ob.children:
    if child.type=='MESH' and len(child.data.polygons)>7200 and dist.min(initial=9000)>490:
     child.data=cloud[j%12];stats['groups']+=1
   continue
  if distance<145 or np.linalg.norm(loc[:2])<1:continue
  if ob.data.name.startswith(('枝叶实形','peach · 株系','willow · 株系','camphor · 株系','湖山 · 岸林疏叶','次生林 · 群落')):
   if ob.modifiers:continue
   if distance>305 or len(ob.data.polygons)>110000:
    span=max(float(ob.dimensions[2]),.1)
    ob.data=cloud[j%12]
    height=np.ptp([v.co.z for v in ob.data.vertices])*abs(ob.scale[2])
    if height>.01:ob.scale*=min(1.32,max(.48,span/height))
    stats['distant tree instances']+=1
  if group in ('11e','11g','11f','02d','02h','12b','07f','07d') and distance>340 and len(ob.data.polygons)>4300 and max(ob.dimensions)<24:
   ob.hide_render=True;stats['small off-shore details']+=1
 print('SIGHTLINE',stats,flush=True)
