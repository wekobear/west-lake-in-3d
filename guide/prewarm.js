// Work only on detached objects. Never change the live camera, light rig or
// render target across an await. The GL context and shader cache are shared.
import * as T from 'three';
import {LakeReflection} from './water.js';
import {waveRegion,preloadWaves,waveBasis} from './ripples.js';
import {stoneTextures} from './stone.js';
import {loadDusk} from './air.js';
import {skylight} from './sky.js';
import {upload} from './stream.js';

const linkedPrograms=new WeakSet();
// Match the exterior programs for both passes (fog, light counts, shadow,
// tone mapping, colour space and mirror clipping all affect the program key).
export async function prewarm(view,node,spot,key,step,worker){
 const renderer=view.renderer,cam=view.camera.clone();
 const stage=new T.Scene();
 stage.fog=new T.FogExp2(0xbccdd0,.00072);
 const sun=new T.DirectionalLight();
 sun.castShadow=true;
 stage.add(sun,new T.HemisphereLight(),new T.DirectionalLight());
 if(spot==='ping'||spot==='lei')stage.add(new T.HemisphereLight());
 if(spot==='san'||key==='258')stage.add(new T.DirectionalLight());
 const base=stage.children.length;
 const extra=stage.children[3];
 const gl=renderer.getContext();
 async function compile(batch,reflected){
  const pending=run(batch,reflected,true);
  // KHR_parallel_shader_compile only links the program. Resolve locations
  // before any geometry uploads to avoid synchronous readback behind a draw.
  const linked=batch.map(o=>renderer.properties.get(o.material).currentProgram);
  await pending;
  for(const program of linked){
   if(!program||linkedPrograms.has(program))continue;
   await step();
   while(!program.isReady())await step(true);
   // Chrome's three synchronous diagnostic-log queries can stall behind
   // a whole reflected frame. Keep full Three diagnostics for failed links.
   const check=renderer.debug.checkShaderErrors;
   try{
    if(gl.getProgramParameter(program.program,gl.LINK_STATUS))renderer.debug.checkShaderErrors=false;
    program.getUniforms();linkedPrograms.add(program);
   }finally{renderer.debug.checkShaderErrors=check}
  }
 }
 // Keep multisampling and attachment format fixed for each target. ANGLE
 // otherwise has to build new Metal pipelines on the first visible draw.
 const display=new T.WebGLRenderTarget(2,2,{samples:view.samples});
 display.isXRRenderTarget=true;
 display.texture.colorSpace=renderer.outputColorSpace;
 display.texture.internalFormat='RGBA8';
 const reflection=new T.WebGLRenderTarget(2,2);
 const shadowKeys=new Set();
 sun.shadow.mapSize.set(4,4);
 const plane=[new T.Plane(new T.Vector3(0,1,0),.012)];
 const water=node.children.find(o=>o.userData.original===2);
 const mirrorMesh=new T.Mesh(new T.PlaneGeometry(),null);
 const mirror=new LakeReflection(view,mirrorMesh);
 let complete=false;
 const sky=skylight(spot,view);
 const waves=waveRegion(key);
 const waveData=waves?preloadWaves(waves).catch(()=>null):null;
 const warm=[],overview=[],textures=new Set(),variants=new Set();
 // Every new geometry needs an upload. For the existing lake only the
 // shader variants change; one representative per format is sufficient.
 function gather(o,existing=false){
  if(!o.isMesh||!o.material||o.userData.original===2)return;
  const m=o.material;
  if(existing){
   if(Array.isArray(m))return;
   const k=[m.type,m.customProgramCacheKey(),m.side,m.vertexColors,m.transparent,!!m.map,!!m.bumpMap,!!o.geometry.attributes.uv,!!o.isInstancedMesh,!!o.instanceColor].join('/');
   if(variants.has(k))return;
   variants.add(k);
   // The descent also exposes low-altitude overview instances while the
   // close-up is still detached. Their lamp and fog counts differ.
   if(spot==='lei')overview.push(o);
   if(o.isInstancedMesh)return;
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
   if(shadow.needsUpdate){
    // r160 computes depth variants before setupLights, using the previous
    // frame's light counts. On arrival that frame is the unshadowed basin.
    sun.castShadow=false;
    if(extra)extra.visible=false;
    try{renderer.render(stage,cam)}finally{
     sun.castShadow=true;
     if(extra)extra.visible=true;
     shadow.needsUpdate=true;
    }
   }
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
  if(view.guide.assets.stepSky?.value)textures.add(view.guide.assets.stepSky.value);
  for(const t of stoneTextures())textures.add(t);
  await step(true);
  for(const tex of textures)if(tex)await upload(renderer,tex,worker,step);
  if(overview.length){
   const fog=stage.fog;
   stage.fog=new T.Fog(0xbccdd0,100,1000);
   sun.castShadow=false;
   if(extra)extra.visible=false;
   for(const o of overview)for(const reflected of [false,true]){
    await step();
    await compile([o],reflected);
   }
   if(extra)extra.visible=true;
   sun.castShadow=true;
   stage.fog=fog;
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
    await step();
    run(batch,reflected,false);
   }
  }
  if(spot==='lei'){
   // ShadowMap reuses one MeshDepthMaterial. Switch instancing explicitly
   // so both untextured variants get linked even after a textured caster.
   const plain=warm.filter(o=>o.castShadow&&!o.material.map);
   const trial=[plain.find(o=>o.isInstancedMesh),plain.find(o=>!o.isInstancedMesh)];
   if(trial.every(Boolean)){
    await step();
    shadowKeys.clear();
    run(trial,true,false);
   }
  }
  await step(true);
  // Allocate the sampler and issue actual water draws on the tiny display
  // target. Linking alone leaves ANGLE's render pipeline cold on first use.
  const previous=renderer.getRenderTarget();
  try{renderer.setRenderTarget(mirror.rt)}finally{renderer.setRenderTarget(previous)}
  await compile([mirrorMesh],false);
  await step();
  run([mirrorMesh],false,false);
  if(waves&&water){
   const wave=await waveData;
   await step(true);
   if(wave?.tex)await upload(renderer,wave.tex,worker,step);
   if(wave&&renderer.capabilities.maxAttributes>=9){
    // Adjacent shots share the source page, but never their wave basis.
    await step();
    mirrorMesh.geometry.dispose();
    const g=node.userData.waveMesh=mirrorMesh.geometry=water.geometry=water.geometry.clone();
    await waveBasis(g,waves,wave,step);
    mirror.mat.defines.BRIDGE_WAVE=1;mirror.mat.needsUpdate=true;
    Object.assign(mirror.mat.uniforms,{c0:{value:new T.Vector3()},c1:{value:new T.Vector3()},phase:{value:0}});
    await step();
    await compile([mirrorMesh],false);
    await step();
    run([mirrorMesh],false,false);
    delete mirror.mat.defines.BRIDGE_WAVE;mirror.mat.needsUpdate=true;
   }
  }
  // mirrorReady means the GPU has passed the last offscreen draw. Poll
  // without a blocking readback; an abort still releases the fence.
  if(renderer.capabilities.isWebGL2){
   const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
   if(!fence)throw Error('离屏绘制不可用');
   try{
    let status;
    do{
     await step(true);
     status=gl.clientWaitSync(fence,0,0);
    }while(status===gl.TIMEOUT_EXPIRED);
    if(status===gl.WAIT_FAILED)throw Error('离屏绘制未完成');
   }finally{gl.deleteSync(fence)}
  }
  complete=true;
  return mirror
 }finally{
  if(!complete)mirror.dispose();
  if(!node.userData.waveMesh)mirrorMesh.geometry.dispose();
  sun.shadow.dispose();display.dispose();reflection.dispose();
 }
}
