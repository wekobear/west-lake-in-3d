// Keep one geometry library for both the museum viewer and the moving eye.
// Pages are positioned with their authored Blender matrices, never recentered.
import * as T from 'three';
import {InteractiveLake} from './detail.js';
import {batchGuide} from './batch.js';

const patches = [
  ['duan',676.67,1762.72,230,[[47,70]]],
  ['bai',531,1555,155,[[194,215],[217,229],[234,237],[241,242],[289,291],[527,530]]],
  ['ping',-18,873,198,[[71,142],[178,187],[500,525],[287,288],[390,395],[408,430],[526,526]]],
  ['san',-23,-610,127,[[292,302],[396,407],[373,373]]],
  ['su',-126.74,-1335.25,130,[[335,348]]],
  ['lei',483,-1258,370,[[303,303],[321,334],[350,372]]]
];
// Mineral streaks, mortar seams and contact staining use fixed metre
// coordinates, so zooming and switching to flight keep the stones aligned.
function terraceStone(src,id){
  const m=src.clone();
  m.customProgramCacheKey=()=>'leifeng-veranda-'+id;
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 plaza;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      plaza=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader='varying vec3 plaza;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 p=(plaza.xz-vec2(482.67,1232.05));
      vec2 tiles=mat2(.999,-.047,.047,.999)*p/vec2(1.08,.63);
      tiles.x+=.5*mod(floor(tiles.y),2.);
      float variation=fract(sin(dot(floor(tiles),vec2(73.12,51.17)))*339.88);
      vec2 f=abs(fract(tiles)-.5);
      vec2 a=fwidth(tiles);
      vec2 seam=smoothstep(.489-a*.55,.5+a*.55,f);
      float edge=max(seam.x,seam.y)*(1.-smoothstep(.10,.83,max(a.x,a.y)));
      float t=abs(normalize(cross(dFdx(plaza),dFdy(plaza))).y);
      float ao=smoothstep(22.,39.,length(p));
      vec3 tile=vec3(.79,.796,.765)*(.59+.13*variation+.19*ao-.27*edge);
      diffuseColor.rgb*=mix(vec3(.76,.747,.68),tile,smoothstep(.55,.82,t));
    `);
  };
  return m;
}
export async function landmarks(scene,glb,view) {
  const [model,trs]=await Promise.all(['models.json','matrices.bin'].map(async(file,i)=>{
    const res=await fetch('./detail/'+file);
    if(!res.ok)throw Error(file);
    return i?new Float32Array(await res.arrayBuffer()):res.json();
  }));
  if(trs.length!==model.placed*16)throw Error('精模定位数据不完整');
  const bank=InteractiveLake.geometryBank(model,view);
  const orig=new Map();
  glb.traverse(o=>{
    const n=o.userData.name||o.name;
    if(n)orig.set(n,o);
  });
  const mats=new T.Matrix4(),regions=patches.map(([key,x,n,r,ranges])=>{
    const items=model.items.filter(([id])=>ranges.some(([a,b])=>id>=a&&id<=b));
    const fallback=new Set(items.map(row=>orig.get(model.names[row[1]])).filter(Boolean));
    // Do not batch a near model with objects which must remain visible at distance.
    for(const node of fallback)node.traverse(o=>{o.userData.roamFallback=true});
    return {key,x,n,r,items,fallback,group:null,loading:false,visible:false};
  });
  const uncull=regions.flatMap(r=>[...r.fallback]).filter(o=>o.visible);
  for(const o of uncull)o.visible=false;
  batchGuide(glb,45);
  for(const o of uncull)o.visible=true;
  const smalls=[];
  glb.traverseVisible(o=>{
    if(!o.isMesh||o.userData.roamFallback)return;
    const name=(o.userData.name||o.name).replace(/^同位实例 /,'').replaceAll('_',' ');
    const bush=/^(映波·草汀|映波 · |南阶 · |湖山 · 林缘灌丛|白堤 · 近岸  结缕草|白堤 · 林下碎草)/.test(name);
    if(bush){
      const c=new T.Vector3();
      if(o.isInstancedMesh)c.copy(o.boundingSphere.center).applyMatrix4(o.matrixWorld);
      else {o.geometry.computeBoundingSphere();c.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld)}
      smalls.push({o,c,d:/冠层|树冠|南阶 · 植/.test(name)?550:/林缘/.test(name)?152:/混生|结缕|林下碎草|低灌/.test(name)?39:95});
    }
    if(!o.material.isShaderMaterial&&!o.material.transparent&&!o.material.name.startsWith('湖水') && !o.isInstancedMesh) {
      o.receiveShadow=true;
      o.castShadow=!/^林带 |岸草|路面/.test(o.material.name);
    }
  });
  const status={loaded:[],visible:[],failed:[],version:model.revision};
  async function load(r){
    r.loading=true;
    const pages=[...new Set(r.items.map(([id])=>model.src[id].file))];
    const group=new T.Group();
    group.name='精模 · '+r.key;
    try{
      const queue=pages.slice();
      async function pull(){while(queue.length)await bank.page(queue.shift())}
      await Promise.all([pull(),pull(),pull()]);
      const byId=new Map();
      for(const [id,,,idx,count] of r.items){
        if(!byId.has(id))byId.set(id,[]);
        for(let j=0;j<count;j++)byId.get(id).push(idx+j);
      }
      for(const [id,indices] of byId){
        const rec=model.src[id];
        for(const [geometry,material] of bank.files.get(rec.file).get(id)){
          let mesh;
          if(indices.length===1){
            mesh=new T.Mesh(geometry,material);
            mesh.matrix.fromArray(trs,indices[0]*16);
            mesh.matrixAutoUpdate=false;
          }else{
            mesh=new T.InstancedMesh(geometry,material,indices.length);
            indices.forEach((index,i)=>mesh.setMatrixAt(i,mats.fromArray(trs,index*16)));
            mesh.computeBoundingSphere();
          }
          if([303,321,350].includes(id))mesh.material=terraceStone(material,id);
          mesh.name=rec.n;mesh.userData.original=id;
          mesh.receiveShadow=true;mesh.castShadow=!material.transparent;
          group.add(mesh);
        }
      }
      r.group=group;group.visible=false;scene.add(group);
      status.loaded.push(r.key);view.dirty=true;
    }catch(err){
      console.warn('精细层未能载入，保留场景模型',r.key,err);
      status.failed.push(r.key);
    }
  }
  function update(pos){
    status.visible.length=0;
    for(const r of regions){
      const dist=Math.hypot(pos.x-r.x,pos.z+r.n,pos.y);
      if(!r.loading&&dist<r.r*1.38)load(r);
      const visible=!!r.group && dist<r.r*(r.visible?1.1:1);
      if(visible)status.visible.push(r.key);
      if(r.visible===visible)continue;
      r.visible=r.group.visible=visible;
      for(const o of r.fallback)o.visible=!visible;
      view.dirty=true;
    }
    for(const {o,c,d} of smalls)o.visible=c.distanceToSquared(pos)<d*d;
  }
  return {status,update};
}
