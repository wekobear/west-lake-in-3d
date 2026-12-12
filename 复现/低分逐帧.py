"""Low-resolution native motion proof at 24 unique frames/second. Resume per shot."""
from pathlib import Path
import hashlib,os,sys,json,shutil,subprocess as sp,zlib,time,struct
for key in ('SHOT','GUARD','DEVICE','BLUR'):os.environ.pop(key,None)
R=Path(__file__).resolve().parent
S=Path(os.environ.get('SCENE',str(R.parent/'WestLake-v0.1.0.blend'))).resolve()
D=Path(sys.argv[1]).resolve();D.mkdir(parents=True,exist_ok=True)
bl='/Applications/Blender.app/Contents/MacOS/Blender'
name='西湖入画-60秒漫游.mp4'
def sha(p):
 h=hashlib.sha256()
 with p.open('rb') as a:
  for x in iter(lambda:a.read(2**20),b''):h.update(x)
 return h.hexdigest()
def valid(p):
 if not p.exists():return False
 a=p.read_bytes()
 if not a.startswith(b'\x89PNG\r\n\x1a\n') or a[16:24]!=struct.pack('>II',640,360):return False
 i=8
 while i+12<=len(a):
  k=int.from_bytes(a[i:i+4],'big');j=i+8+k
  if j+4>len(a) or zlib.crc32(a[i+4:j])!=int.from_bytes(a[j:j+4],'big'):return False
  if a[i+4:i+8]==b'IEND':return j+4==len(a)
  i=j+4
 return False
cfg={q.name:sha(q) for q in (R/'低分减载.py',R/'短片帧.py')}
cfg.update(scene=sha(S),width=640,spp=6,count=1440,fps=24)
stamp=D/'scene.json'
if stamp.exists():
 if json.loads(stamp.read_text())!=cfg:raise RuntimeError('场景或渲染程序改变，需另选输出目录')
elif list(D.glob('xh_*.png')):raise RuntimeError('已有来源不明的渲染帧，请改用新目录')
else:stamp.write_text(json.dumps(cfg,ensure_ascii=False))
def image(f):return D/('xh_%04d.png'%f)
for first,last in [(1,288),(289,432),(433,504),(505,648),(649,840),(841,1032),(1033,1188),(1189,1440)]:
 missing=0
 for f in range(first,last+1):
  p=image(f)
  if not valid(p):
   if p.exists():p.rename(D/(p.name+'.bad-'+str(time.time_ns())))
   missing+=1
 if missing==0:continue
 if shutil.disk_usage(D).free<5*1024**3:raise OSError('当前系统盘空间不足，进度已保留')
 print('SHOT',first,last,missing,time.strftime('%F %T'),flush=True)
 sp.run(['nice','-n','5',bl,'--disable-autoexec','-b',S,'-t','5','--python-exit-code','1','-P',R/'低分减载.py','-P',R/'短片帧.py','--',D,'640','6',str(first),str(last),'1'],check=True)
 if not all(valid(image(f)) for f in range(first,last+1)):raise ValueError('PNG 检查失败，请复跑')
 print('DONE',first,last,time.strftime('%F %T'),flush=True)
if len({sha(image(f)) for f in range(1,1441)})!=1440:raise RuntimeError('源帧重复，需复核')
tmp=D/'encoding.mp4'
sp.run(['ffmpeg','-hide_banner','-loglevel','error','-nostdin','-y','-framerate','24','-start_number','1','-i',D/'xh_%04d.png','-frames:v','1440','-c:v','libx264','-preset','medium','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',tmp],check=True)
tmp.replace(D/name)
print('ENCODED',D/name,flush=True)
