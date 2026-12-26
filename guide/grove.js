import * as T from 'three';
// Each intermediate mesh is a decimation of the corresponding evaluated Blender
// plant. Coordinates stay in metres. Never draw an intermediate over the full tree.

// Share one real sun direction between full-resolution trees, the grove
// and far stands; the material's regular light response is retained in front.
const canopySun=new T.Vector3(.9667379,.1025959,-.2342902).normalize();
export function setCanopySun(dir){canopySun.copy(dir).normalize()}
export function canopyPatch(mat,{backlit=.22,sky=.52}={}){
 const holder={uSunDirW:{value:canopySun},uBacklit:{value:backlit},uSky:{value:sky}};
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,holder);
  sh.fragmentShader=sh.fragmentShader
   .replace('#include <common>','$&\nuniform vec3 uSunDirW;uniform float uBacklit;uniform float uSky;')
    .replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     {
      vec3 sdV=normalize(mat3(viewMatrix)*uSunDirW);
      vec3 geoN=gl_FrontFacing?normal:-normal;
      float light=dot(geoN,sdV);
      float sky=mix(uSky,1.,smoothstep(-.42,.68,light));
      reflectedLight.directDiffuse*=mix(uBacklit,.94,smoothstep(-.36,.66,light));
      reflectedLight.indirectDiffuse*=sky;
      // Transmitted light along thin leaf edges; avoid tinting reduced bark.
      float chlorophyll=smoothstep(.001,.025,diffuseColor.g-diffuseColor.r);
      float rim=pow(1.-abs(dot(geoN,normalize(vViewPosition))),2.);
      float back=pow(max(dot(sdV,-normalize(vViewPosition)),0.),3.);
      reflectedLight.indirectDiffuse+=vec3(.061,.093,.029)*chlorophyll*(.24+.7*rim+back)*(.61+.39*sky);
     }`);
 };
 return /^林色[0-9]+$/.test(mat.name)?woodland(mat,true):mat;
}
const near=canopyPatch(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:new T.Color(.012,.021,.009)}),{backlit:.2,sky:.46});
// Only the unindexed near LOD stores each leaf triangle independently.
 // Fade its narrow tips into multisample coverage. Keep the shadow mesh,
 // indexed original geometry, bark, and distant forest batches unchanged.
const shadeNear=near.onBeforeCompile;
near.alphaToCoverage=true;
near.customProgramCacheKey=()=>'near-leaf-tips-63';
near.onBeforeCompile=(s,r)=>{
 shadeNear(s,r);
 if(!r.capabilities.isWebGL2)return;
 s.vertexShader='varying vec3 leafBary;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    int corner=gl_VertexID%3;
    leafBary=corner==0?vec3(1.,0.,0.):corner==1?vec3(0.,1.,0.):vec3(0.,0.,1.);
 `);
 s.fragmentShader='varying vec3 leafBary;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    #include <opaque_fragment>
    float tip=max(leafBary.x,max(leafBary.y,leafBary.z));
    float leafGreen=smoothstep(.003,.033,diffuseColor.g-diffuseColor.r);
    gl_FragColor.a*=1.-.78*leafGreen*smoothstep(.68,1.,tip);
 `);
};
// The coarse shore and forest batches were flat-shaded before; lighting them
// with the same canopy model keeps tree lines coherent across the LOD switch.
const far=canopyPatch(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:new T.Color(.012,.021,.009)}),{backlit:.18,sky:.42});
// Full and reduced secondary woodland share a crown envelope in local metres.
// Project the outer twigs onto the current solar direction in world coordinates.
// Preserve the original material response on the timber, including coarse levels.
function woodland(m,full=false){
 const inherit=m.onBeforeCompile;
 m.customProgramCacheKey=()=>full?'full-crown-v3':'reduced-crown-v3';
 m.onBeforeCompile=s=>{
  inherit(s);
  s.vertexShader='varying vec2 leafLight; uniform vec3 uSunDirW;\n'+s.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 crown=(position-vec3(0.,6.15,0.))*.2;
    vec3 reach=crown;
    #ifdef USE_INSTANCING
    reach=mat3(instanceMatrix)*reach;
    #endif
    reach=mat3(modelMatrix)*reach;
    float sunward=dot(reach,uSunDirW)/max(length(reach),.07);
    float outer=smoothstep(-.46,1.,sunward+.4*crown.y);
    float foliage=${full?'1.':'smoothstep(0.,.018,color.g-color.r)'};
    leafLight=vec2(outer*smoothstep(-.74,.17,crown.y),foliage);
   `);
  s.fragmentShader='varying vec2 leafLight;\n'+s.fragmentShader.replace('#include <aomap_fragment>',`
    float vis=leafLight.x,leaf=leafLight.y;
    // Average the sun-facing leaf cluster, avoiding flickering subpixel tips.
    reflectedLight.directDiffuse*=mix(1.,mix(.32,.54,vis),leaf);
    reflectedLight.indirectDiffuse*=mix(1.,mix(.78,1.03,vis),leaf);
    // Approximate multiple scattering from neighbouring leaves as a
    // shared green bounce, retaining most of the local Blender pigment.
    vec3 pigment=mix(diffuseColor.rgb,vec3(.075,.113,.040),.40);
    reflectedLight.directSpecular*=mix(1.,.68,leaf);
    reflectedLight.indirectDiffuse+=pigment*vec3(1.13,.97,.54)
       *(.092+.565*vis)*leaf;
    #include <aomap_fragment>
   `);
 };
 return m
}
function reduced(base){
 const m=base.clone();m.alphaToCoverage=false;
 m.onBeforeCompile=base===near?shadeNear:base.onBeforeCompile;return woodland(m)
}
const woodNear=reduced(near),woodFar=reduced(far);
let load;
async function banks(){
 if(!load)load=fetch('./crowns.bin').then(r=>{if(!r.ok)throw Error('树木数据');return r.arrayBuffer()}).then(ab=>{
  const index=new Map(),v=new DataView(ab);
  for(let i=0;i<ab.byteLength;){
   const key=v.getUint32(i,true)*4+v.getUint32(i+4,true),n=v.getUint32(i+8,true),scale=v.getFloat32(i+12,true);i+=16;
   if(n%3||!n||n*10>ab.byteLength-i||index.has(key)||!Number.isFinite(scale))throw Error('树木索引异常');
   index.set(key,{i,n,scale});i+=n*10
  }
  return {v,index}
 }).catch(e=>{load=null;throw e});
 return load
}
function unpack({v,index},code){
 const data=index.get(code);if(data.geom)return data.geom;
 const {n,scale,i}=data;
 const p=new Float32Array(n*3),c=new Float32Array(n*3);
 for(let j=0,offset=i;j<n;j++,offset+=10)for(let a=0;a<3;a++){
  p[j*3+a]=scale*v.getInt16(offset+a*2,true);c[j*3+a]=v.getUint8(offset+6+a)/1020
 }
 const geo=data.geom=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(c,3));
 // All levels now carry normals so the lit/shaded split survives decimation.
 geo.computeVertexNormals();
 geo.computeBoundingSphere();
 return geo
}
export function standDistance(id){
 return (id===349||id>=387&&id<=389)?148:(id>=11&&id<=24)?655:0
}
// The first primitive in these original Blender pages contains only bark.
// Range ends and vertex strides are checked against the actual GLB at build time.
const woodRanges={"148": ["04-5.glb", [15901, 15898], 6112, 101124, 261888, 10932], "173": ["04-30.glb", [16063], 6112, 110714, 289674, 10932], "151": ["04-8.glb", [15934], 6108, 203264, 597348, 10932], "171": ["04-28.glb", [16061], 5172, 86308, 161706, 10932]};
const nearWood={B5:[148,173],390:[151,171,173]};
async function barkSlice(data,model,id){
 const page=data.index.get(id*4);
 if(page.loading)return page.loading;
 const [file,places,i,nv,ni,skip]=woodRanges[id];
 const length=i+nv*24+ni*4;
 page.loading=(async()=>{
  if(file!==model.src[id].file||skip>=page.n||ni%3)throw Error('柳岸树木索引异常');
  const response=await fetch('./detail/'+file,{headers:{Range:'bytes=0-'+(length-1)}});
  if(response.status!==206||!response.headers.get('Content-Range')?.startsWith('bytes 0-'+(length-1)+'/')){
   await response.body?.cancel();
   throw Error('未提供局部分段，沿用树冠模型')
  }
  const ab=await response.arrayBuffer(),v=new DataView(ab);
  if(v.byteLength!==length||v.getUint32(0,true)!==0x46546c67||v.getUint32(12,true)+28!==i)throw Error('树干分段不匹配');
  const desc=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,i-28)));
  const mesh=desc.nodes.find(node=>node.extras?.sourceId===id)?.mesh;
  const pr=desc.meshes[mesh]?.primitives[0];
  if(!pr||desc.accessors[pr.indices]?.count!==ni||desc.accessors[pr.attributes.POSITION]?.count!==nv)throw Error('树干几何不匹配');
  page.wood={places,skip,ni,nv,i,ab,desc,q:desc.materials[pr.material]};
  return page.wood
 })().catch(e=>{page.loading=null;console.warn('白堤局部精模',e.message);return null});
 return page.loading
}
function willowTimber(data,code){
 const page=data.index.get(code),w=page.wood;
 if(w.pair)return w.pair;
 const {i,nv,ni,skip,ab}=w,geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(ab,i,nv*3),3));
 const normals=new T.InterleavedBuffer(new Int8Array(ab,i+nv*12,nv*4),4);
 geo.setAttribute('normal',new T.InterleavedBufferAttribute(normals,3,0,true));
 geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(ab,i+nv*16,nv*2),2));
 geo.setIndex(new T.BufferAttribute(new Uint32Array(ab,i+nv*24,ni),1));
 const original=unpack(data,code),leaves=new T.BufferGeometry();
 for(const [name,a] of Object.entries(original.attributes))leaves.setAttribute(name,a);
 leaves.setDrawRange(skip,page.n-skip);
 return w.pair=[leaves,geo]
}
// Around Leifeng a single species can wrap all the way behind the eye.
// Keep every placement and LOD, but give the main, mirror and shadow
// cameras smaller independent frustum bounds instead of one lake-sized ball.
// A wide frustum sees most sectors at once. A single batch per species
// then saves hundreds of draw calls and retains the exact same geometry.
const narrow=matchMedia('(orientation: portrait)');
export function standBatches(indices,geometry,trs,eye,range){
 const vertices=geometry.index?.count||geometry.attributes.position.count;
 if(!range||!narrow.matches||indices.length<12||vertices*indices.length<90000)return [indices];
 const sectors=new Map();
 for(const j of indices){
  const x=trs[j*16+12]-eye.x,z=trs[j*16+14]-eye.z;
  const key=Math.floor(Math.atan2(x,z)*4/Math.PI)+(x*x+z*z>range*range?10:0);
  if(!sectors.has(key))sectors.set(key,[]);
  sectors.get(key).push(j);
 }
 return sectors.values()
}
export async function grove(model,trs,skip,eye,aim,dusk=false,localWood=null,checkpoint){
 const split=[];
 const shoreDetail=dusk?shoreLevels(model,trs,skip,eye):null;
 const data=await banks(),batches=new Map(),wood=new T.Group(),m=new T.Matrix4(),tint=new T.Color();
 const bark=new Map();
 if(localWood)await Promise.all(nearWood[localWood.key].map(async id=>{
  const w=await barkSlice(data,model,id);
  if(w)bark.set(id*4,localWood.material(w.q,w.desc,id))
 }));
 let count=0,total=0;
 for (const [id,j,c,at,n,x,y,z] of model.items){
  if(!data.index.has(id*4))continue;
  await checkpoint();
  const shrub=id===349||(id>=387&&id<=389)||id===186||id===187;
  const range=n===1?(shrub?172:1700):standDistance(id);
  for(let j=at;j<at+n;j++){
   if(skip.has(j))continue;
   let X=n===1?x:trs[j*16+12],Z=n===1?z:trs[j*16+14];
   const dist=Math.min(Math.hypot(eye.x-X,eye.z-Z),Math.hypot(aim.x-X,aim.z-Z));
   if(dist>range)continue;
   const u=shrub?dist*1.65:dist;
   const inRange=eye.x>430&&eye.z< -1450&&eye.x<950&&eye.z> -2120&&u<408;
   // Use finer decimations from the same GLBs for the north-shore tree line.
   const shore=inRange&&id>=5&&id<=10&&X>365&&X<690&&Z>-2030&&Z< -1795;
   const crossing=shore&&Math.hypot(X-539,Z+1924)<44;
   // The same mid-distance crown meshes follow the north slope beyond the first line.
   const hillside=id>=5&&id<=10&&X>215&&X<678&&Z>-2090&&Z< -1788;
   const baseline=crossing||shore&&u<265?0:hillside&&u>=130&&u<485?1:n===1?(u<47?0:u<130?1:u<335?2:3):(u<21?0:u<60?1:u<140?2:3);
   const level=Math.min(baseline,shoreDetail?.get(j)??3),code=id*4+level;
   if(bark.has(code)&&data.index.get(code).wood.places.includes(j)){
    split.push([code,[j],true]);continue
   }
   let list=batches.get(code);if(!list)batches.set(code,list=[]);
   list.push(j)
  }
 }
 for(const [code,group,separate] of [...batches,...split]){
  await checkpoint();
  const [geom,trunk]=separate?willowTimber(data,code):[unpack(data,code)],fine=code%4===0;
  for(const indices of standBatches(group,geom,trs,eye,dusk?250:0)){
   if(trunk){
    const o=new T.Mesh(trunk,bark.get(code));
    o.name='白堤枝干 '+code/4;o.userData.placements=indices;
    o.matrix.fromArray(trs,indices[0]*16);o.matrixAutoUpdate=false;
    o.castShadow=o.receiveShadow=true;wood.add(o);
    total+=(trunk.index.count-geom.drawRange.start)/3
   }
   const mat=code>=20&&code<44?(fine?woodNear:woodFar):(fine?near:far);
   const b=new T.InstancedMesh(geom,mat,indices.length);
   b.castShadow=b.receiveShadow=fine;b.name='原址树木 '+Math.floor(code/4);
   indices.forEach((i,n)=>{
    b.setMatrixAt(n,m.fromArray(trs,i*16));let v=Math.sin(i*45.092)*.12+Math.sin(i*2.173)*.15;
    b.setColorAt(n,tint.setRGB(.90+v,1.02+v*.62,.98+v*.45))
   });
   b.userData.placements=indices;b.computeBoundingSphere();wood.add(b);total+=geom.attributes.position.count/3*indices.length;count+=indices.length
  }
 }
 wood.name='近岸植被';wood.userData={count,total};return wood
}
// Preserve trunks under projected shoreline crowns. The coarsest 98-triangle
// simplification omits the base of several trunks. Use the shared crown page
// and keep the fine tiers bounded even when entering dense stands on foot.
function shoreLevels(model,trs,skip,eye){
 const queue=[],levels=new Map();
 for(const [id,j,c,at,n] of model.items){
  if(id<11||id>24)continue;
  for(let i=at;i<at+n;i++){
   if(skip.has(i))continue;
   const offset=i*16,x=trs[offset+12],y=trs[offset+13],z=trs[offset+14];
   const dist=Math.hypot(x-eye.x,y-eye.y,z-eye.z);
   if(dist>440)continue;
   // Give low-lying shore trees a small priority where their footing is exposed.
   const score=dist*(y<1.6?.78:1.);
   queue.push([score,i])
  }
 }
 queue.sort((a,b)=>a[0]-b[0]);
 for(let j=0;j<queue.length&&j<620;j++){
  const [score,i]=queue[j];
  levels.set(i,j<54&&score<166?0:j<178&&score<258?1:2)
 }
 return levels
}
