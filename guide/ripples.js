import * as T from 'three';

// The film uses a 24 Hz timebase. Each coefficient packet addresses the original
// lake's vertices, including split seams. Only the visible reach needs moving.
const regions=new Map();
function reach(name,count,offset,length,keys){
 const zone={name,count,offset,length};
 for(const key of keys)regions.set(key,zone)
}
reach('bridge',32461,0,288,['258','100','A2','A3','A4','A5']);
reach('boat',19328,288,216,['390','455','B4','B6']);
reach('hall',23958,504,144,['G2','C5','560','C2','C3']);
reach('pools',25320,648,384,['760','948','D2','D3','D4']);
reach('sudi',14165,1032,156,['1100','E2','E4']);
export const waveRegion=key=>regions.get(key);
export const wallLight={atlas:{value:null},phase:{value:-1}};
const button=()=>document.getElementById('bridge-play');
const packets=new Map();
// Both sets are indexed by the same surface and 288 wave times.
const setting=new URLSearchParams(location.search).get('light');
const bounce=setting==='trial'?'bridge-light':setting==='soft'?'bridge-base':'bridge-sun';
export function preloadWaves(zone){
 const {name,count}=zone;
 if(!packets.has(name))packets.set(name,Promise.all([
  fetch('./detail/'+name+'-motion.bin').then(r=>{if(!r.ok)throw Error('水面波形不可用');return r.arrayBuffer()}),
  name==='bridge'?new T.TextureLoader().loadAsync('./detail/'+bounce+'.png'):null
 ]).then(([ab,tex])=>{
  const header=new DataView(ab);
  const n=header.getUint32(4,true),m=header.getUint32(8,true);
  if(header.getUint32(0,false)!==0x57423531||n!==132198||m!==count||header.getUint32(12,true)!==40||ab.byteLength!==16+m*40||
    tex&&(tex.image.width!==3072||tex.image.height!==1728))throw Error('光照与湖面版本不同');
  if(tex){
   tex.generateMipmaps=false;tex.minFilter=tex.magFilter=T.LinearFilter;tex.colorSpace=T.NoColorSpace;
  }
  const ids=new Uint32Array(m),rows=new Int16Array(ab,16);
  for(let i=0;i<m;i++){
   ids[i]=header.getUint32(16+i*40,true);
   if(ids[i]>=n||(i&&ids[i]<=ids[i-1]))throw Error('波形索引异常')
  }
  return {ids,rows,n,tex}
 }).catch(e=>{packets.delete(name);throw e}));
 return packets.get(name)
}
export async function waveBasis(g,zone,{ids,rows,n},step){
 let basis=g.getAttribute('key0')?.data;
 if(!basis){
  basis=new T.InterleavedBuffer(new Int16Array(n*18),18);
  for(let j=0;j<6;j++)g.setAttribute('key'+j,new T.InterleavedBufferAttribute(basis,3,j*3,true));
 }
 if(basis.reach!==zone.name){
  basis.array.fill(0);
  for(let i=0;i<ids.length;i++){
   if(step&&!(i%1024))await step();
   for(let j=0;j<18;j++)basis.array[ids[i]*18+j]=rows[i*20+2+j];
  }
  basis.needsUpdate=true;basis.reach=zone.name;
 }
}
const modes=[.3162432811342,.3966968389139,.4988603285045];
export class LakeTime{
 constructor(view,reflection,zone,root){
  this.view=view;this.reflection=reflection;this.zone=zone;this.end=zone.length-1;
  this.frame=0;this.running=false;this.elapsed=0;this.last=0;
  this.load(root);
 }
 async load(root){
  try{
   const {ids,rows,n,tex}=await preloadWaves(this.zone);
   if(this.closed)return;
   const r=this.reflection,g=r.surface.geometry,mat=r.mat;
   if(g.attributes.position.count!==n||this.view.renderer.capabilities.maxAttributes<9)throw Error('此设备使用静态湖面');
   if(root.userData.rig){
    this.rig=root.userData.rig;delete root.userData.rig;
   }else if(this.zone.name==='boat'){
    const {loadMoor}=await import('./moor.js');
    if(this.closed)return;
    const rig=await loadMoor(root);
    if(this.closed){rig.dispose();return}
    this.rig=rig
   }
   if(g.getAttribute('key0')?.data.reach!==this.zone.name){
    await waveBasis(g,this.zone,{ids,rows,n});
    if(this.closed)return;
   }
   this.bound=true;
   mat.defines.BRIDGE_WAVE=1;
   mat.uniforms.c0={value:new T.Vector3()};mat.uniforms.c1={value:new T.Vector3()};mat.uniforms.phase={value:0};
   mat.needsUpdate=true;
   if(tex)wallLight.atlas.value=tex;
   this.renderAt(0);
   this.motion=matchMedia('(prefers-reduced-motion: reduce)');
   this.pauseMotion=()=>{if(this.motion.matches){this.running=false;this.last=0;this.status()}};
   this.motion.addEventListener('change',this.pauseMotion);
   this.running=!this.motion.matches;
   this.status();
   button().onclick=()=>{
    if(this.frame===this.end){this.elapsed=0;this.renderAt(0)}
    this.running=!this.running;this.last=0;this.status();
   };
  }catch(e){
   if(!this.closed){this.dispose();console.warn('使用静态湖面',e.message)}
  }
 }
 status(){
  const b=button(),done=this.frame===this.end;
  b.hidden=false;
  b.textContent=this.running?'暂停水波':done?'重播水波':'播放水波';
  b.title=(this.rig?'湖面与系舟':'湖面')+' · '+this.zone.length/24+' 秒';
  b.setAttribute('aria-pressed',String(this.running))
 }
 renderAt(frame){
  this.frame=frame;
  const u=this.reflection.mat.uniforms,t=this.zone.offset+frame;
  u.phase.value=t/24;
  u.c0.value.fromArray(modes.map(k=>Math.cos(k*t)));
  u.c1.value.fromArray(modes.map(k=>Math.sin(k*t)));
  wallLight.phase.value=this.zone.name==='bridge'?Math.round(frame):-1;
  this.rig?.setFrame(Math.round(frame),u.vessel.value);
  this.view.dirty=true;
 }
 tick(now){
  if(!this.running||this.closed)return;
  if(this.last)this.elapsed+=Math.min(.12,Math.max(0,(now-this.last)*.001));
  this.last=now;
  // Evaluate the continuous quadrature basis at display time. Stored
  // mooring transforms and the 24 Hz wall atlas stay on their source frames.
  const frame=Math.min(this.end,this.elapsed*24);
  if(frame!==this.frame)this.renderAt(frame);
  if(frame===this.end){this.running=false;this.status()}
 }
 dispose(){
  if(this.closed)return;
  this.closed=true;this.running=false;
  this.motion?.removeEventListener('change',this.pauseMotion);
  this.rig?.dispose();
  if(this.bound){
   const r=this.reflection;
   delete r.mat.defines.BRIDGE_WAVE;r.mat.needsUpdate=true;
  }
  wallLight.phase.value=-1;button().hidden=true;button().onclick=null;
 }
}
