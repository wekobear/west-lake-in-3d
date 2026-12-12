import bpy,os,time,sys,pathlib
s=bpy.context.scene;w=pathlib.Path(__file__).resolve().parent;args=sys.argv[sys.argv.index('--')+1:]
out,width,spp,first,last,step=args;d=pathlib.Path(out).resolve();d.mkdir(parents=True,exist_ok=True)
width,spp,first,last,step=map(int,(width,spp,first,last,step))
pref=bpy.context.preferences.addons['cycles'].preferences;pref.compute_device_type='METAL';pref.refresh_devices()
for dev in pref.devices:dev.use=dev.type=='METAL'
s.cycles.device=os.environ.get('DEVICE','GPU')
s.cycles.samples=spp;s.cycles.adaptive_min_samples=min(spp,16);s.cycles.use_animated_seed=False;s.render.use_persistent_data=True;s.render.resolution_percentage=100;s.render.resolution_x=width;s.render.resolution_y=width*9//16;s.cycles.use_adaptive_sampling=spp>=8;s.cycles.max_bounces=8;s.cycles.diffuse_bounces=4;s.render.use_motion_blur=os.getenv('BLUR','1')=='1'
s.frame_start=first;s.frame_end=last;s.frame_step=step;s.render.filepath=str(d/'xh_####');s.render.use_overwrite=False;s.render.use_placeholder=False;s.render.image_settings.compression=16
# Working resolution on the Mac mini. Retain physical blur, real glass, water, motion and editable geometry.
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=2
s.cycles.glossy_bounces=2
s.cycles.transmission_bounces=4
s.render.use_motion_blur=True
print('OPTICS',s.render.use_motion_blur,s.render.motion_blur_shutter,s.view_settings.view_transform,s.view_settings.look,s.view_settings.exposure,flush=True)
print('FILES',[(i.name,i.filepath) for i in bpy.data.images if i.source=='FILE' and not i.packed_file],flush=True)
before=time.time()
def stats(sc,*args):
 global before
 print('FRAME',sc.frame_current,sc.camera.name,width,spp,round(time.time()-before,3),flush=True);before=time.time()
bpy.app.handlers.render_write.append(stats)
bpy.ops.render.render(animation=True)
