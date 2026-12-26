// Work only on detached objects. Never change the live camera, light rig or
// render target across an await. The GL context and shader cache are shared.
import * as T from 'three';
import {LakeReflection} from './water.js';
import {waveRegion,preloadWaves} from './ripples.js';
import {stoneTextures} from './stone.js';
import {loadDusk} from './air.js';
import {skylight} from './sky.js';

export function workBudget(signal){
 let until=performance.now()+6,frame;
 return async function checkpoint(force=false){
  signal?.throwIfAborted();
  if(!force&&performance.now()<until)return;
  // All fetch/decode and vegetation jobs share one deadline.
  frame??=new Promise(requestAnimationFrame).then(()=>{frame=null;until=performance.now()+6});
  await frame;
  signal?.throwIfAborted();
 };
}

// Match the exterior programs for both passes (fog, light counts, shadow,
// tone mapping, colour space and mirror clipping all affect the program key).
export async function prewarm(view,node,spot,key,step){
 const renderer=view.renderer,cam=view.camera.clone();
 const stage=new T.Scene();
 stage.fog=new T.FogExp2(0xbccdd0,.00072);
 const sun=new T.DirectionalLight();
 sun.castShadow=true;
 stage.add(sun,new T.HemisphereLight(),new T.DirectionalLight());
 if(spot==='ping'||spot==='lei')stage.add(new T.HemisphereLight());
 if(spot==='san'||key==='258')stage.add(new T.DirectionalLight());
 const base=stage.children.length;
 const programs=new Set(),gl=renderer.getContext();
 async function compile(batch,reflected){
  const pending=run(batch,reflected,true);
  // KHR_parallel_shader_compile only links the program. Resolve locations
  // before any geometry uploads to avoid synchronous readback behind a draw.
  const linked=batch.map(o=>renderer.properties.get(o.material).currentProgram);
  await pending;
  for(const program of linked){
   if(!program||programs.has(program))continue;
   programs.add(program);
   await step(true);
   while(!program.isReady())await step(true);
   // Chrome's three synchronous diagnostic-log queries can stall behind
   // a whole reflected frame. Keep full Three diagnostics for failed links.
   const check=renderer.debug.checkShaderErrors;
   try{
    if(gl.getProgramParameter(program.program,gl.LINK_STATUS))renderer.debug.checkShaderErrors=false;
    program.getUniforms();
   }finally{renderer.debug.checkShaderErrors=check}
  }
 }
 // Keep multisampling and attachment format fixed for each target. ANGLE
 // otherwise has to build new Metal pipelines on the first visible draw.
 const display=new T.WebGLRenderTarget(2,2,{samples:gl.getParameter(gl.SAMPLES)});
 display.isXRRenderTarget=true;
 display.texture.colorSpace=renderer.outputColorSpace;
 display.texture.internalFormat='RGBA8';
 const reflection=new T.WebGLRenderTarget(2,2);
 const shadowKeys=new Set();
 sun.shadow.mapSize.set(4,4);
 const plane=[new T.Plane(new T.Vector3(0,1,0),.012)];
 const mirrorMesh=new T.Mesh(new T.PlaneGeometry(),null);
 const mirror=new LakeReflection(view,mirrorMesh);
 let complete=false;
 const sky=skylight(spot,view);
 const waves=waveRegion(key);
 const waveData=waves?preloadWaves(waves).catch(()=>null):null;
 const warm=[],textures=new Set(),variants=new Set();
 // Every new geometry needs an upload. For the existing lake only the
 // shader variants change; one representative per format is sufficient.
 function gather(o,existing=false){
  if(!o.isMesh||!o.material||o.userData.original===2)return;
  const m=o.material;
  if(existing){
   if(o.isInstancedMesh||Array.isArray(m))return;
   const k=[m.type,m.customProgramCacheKey(),m.side,m.vertexColors,m.transparent,!!m.map,!!m.bumpMap,!!o.geometry.attributes.uv].join('/');
   if(variants.has(k))return;
   variants.add(k);
   o=new T.Mesh(o.geometry,m);
  }
  if(m.map)textures.add(m.map);
  warm.push(o);
 }
 node.traverse(o=>gather(o));
 view.glb.traverse(o=>gather(o,true));
 for(const mesh of [view.region.city,view.region.woods,view.region.land,sky])gather(mesh);
 // A tiny target with display encoding selects the same r160 programs as
 // the main framebuffer. Its linear counterpart uses the reflected pass.
 function run(batch,reflected,compile){
  const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
  const shadow=renderer.shadowMap;
  const {enabled,autoUpdate,needsUpdate,type}=shadow;
  const ranges=new Map(),culling=[];
  try{
   Object.assign(shadow,{enabled:true,autoUpdate:false,needsUpdate:false,type:T.PCFSoftShadowMap});
   renderer.setRenderTarget(reflected?reflection:display);
   // Prime the shadow depth pipeline per caster format without touching
   // the live light's map or invalidating its cached shadow.
   if(reflected&&!compile)for(const o of batch)if(o.castShadow){
    const k=[!!o.isInstancedMesh,!!o.instanceColor,o.material.side,!!o.material.map].join('/');
    if(!shadowKeys.has(k)){shadowKeys.add(k);shadow.needsUpdate=true}
   }
   renderer.clippingPlanes=reflected?plane:[];
   if(compile)renderer.render(stage,cam); // initialise this pass's clipping state
   for(const o of batch){
    const g=o.geometry;
    if(!ranges.has(g))ranges.set(g,{...g.drawRange});
    g.setDrawRange(g.drawRange.start,3);
    culling.push(o.frustumCulled);o.frustumCulled=false;
    stage.children.push(o);
   }
   return compile?renderer.compileAsync(stage,cam):renderer.render(stage,cam);
  }finally{
   stage.children.length=base;
   for(const [g,r] of ranges)g.setDrawRange(r.start,r.count);
   batch.forEach((o,i)=>o.frustumCulled=culling[i]);
   Object.assign(shadow,{enabled,autoUpdate,needsUpdate,type});
   renderer.clippingPlanes=planes;
   renderer.setRenderTarget(old);
  }
 }
 try{
  if(spot==='lei')textures.add(loadDusk());
  for(const t of stoneTextures())textures.add(t);
  await step(true);
  for(const tex of textures){
   if(!tex?.image?.decode)continue;
   await tex.image.decode().catch(()=>{});
   await step(true);renderer.initTexture(tex);
  }
  // One tiny draw per mesh primes binding states and vertex/index buffers.
  // Bound the batch by byte count as well as the number of draw calls.
  const signatures=new Set();
  for(let i=0;i<warm.length;){
   const batch=[];let bytes=0;
   while(i<warm.length&&batch.length<12&&bytes<4000000){
    const o=warm[i],g=o.geometry,m=o.material;
    const k=[m.type,m.customProgramCacheKey(),m.side,m.vertexColors,m.transparent,!!m.map,!!m.bumpMap,!!g.attributes.uv,!!o.isInstancedMesh,!!o.instanceColor].join('/');
    const size=(g.attributes.position?.count||0)*24+(g.index?.array.byteLength||0);
    if(batch.length&&(!signatures.has(k)||bytes+size>4000000))break;
    signatures.add(k);i++;
    bytes+=size;
    batch.push(o);
   }
   for(const reflected of [false,true]){
    await step();
    await compile(batch,reflected);
    await step(bytes>4000000&&!reflected);
    run(batch,reflected,false);
   }
  }
  await step(true);
  await compile([mirrorMesh],false);
  if(waves){
   const wave=await waveData;
   await step(true);
   if(wave?.tex)renderer.initTexture(wave.tex);
   mirror.mat.defines.BRIDGE_WAVE=1;mirror.mat.needsUpdate=true;
   await compile([mirrorMesh],false);
   delete mirror.mat.defines.BRIDGE_WAVE;mirror.mat.needsUpdate=true;
  }
  complete=true;
  return mirror
 }finally{
  if(!complete)mirror.dispose();
  mirrorMesh.geometry.dispose();sun.shadow.dispose();display.dispose();reflection.dispose();
 }
}
