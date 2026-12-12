import {binary} from './net.js';
import {standDistance} from './grove.js';
import * as T from 'three';
let shared;
const material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
export async function forest(model,trs,skip,eye,aim){
 if(!shared)shared=binary('./bosque.bin').then(ab=>{
  const parts=new Map();let j=0;
  while(j<ab.byteLength){
   const [k,level,n]=new Uint32Array(ab,j,3);j+=12;
   const ib=new T.InterleavedBuffer(new Float32Array(ab,j,6*n),6);j+=n*24;
   const g=new T.BufferGeometry();g.setAttribute('position',new T.InterleavedBufferAttribute(ib,3,0));g.setAttribute('color',new T.InterleavedBufferAttribute(ib,3,3));
   parts.set(k*4+level,g)
  }return parts
 });
 const parts=await shared,root=new T.Group(),groups=new Map(),tmp=new T.Matrix4(),color=new T.Color();
 const dx=eye.x,dz=eye.z;
 for(const [id,idx,c,at,n] of model.items){
  if(!parts.has(id*4))continue;
  for(let j=at;j<at+n;j++){
   if(skip.has(j))continue;
   const off=j*16,x=trs[off+12],z=trs[off+14],
     dd=Math.min((x-dx)**2+(z-dz)**2,(x-aim.x)**2+(z-aim.z)**2);
   if(dd>3800**2||dd<=standDistance(id)**2)continue;
   let level=dd<88**2?0:dd<310**2?1:dd<780**2?2:3;
   if(level===3 && j%2===1 && dd>1700**2)continue;
   if(id>=440 && dd>260**2)continue;
   let k=id*4+level;
   if(!groups.has(k))groups.set(k,[]);
   groups.get(k).push(j)
  }
 }
 for(const [k,indices] of groups){
  const g=parts.get(k),mesh=new T.InstancedMesh(g,material,indices.length);
  let p=0;for(const j of indices){
   mesh.setMatrixAt(p,tmp.fromArray(trs,j*16));
   const v=Math.sin(j*1.023)*.17+Math.cos(j*.712)*.13;
   mesh.setColorAt(p++,color.setRGB(.96+v*1.14,.93+v*.79,1.12+v*.4))
  }
  mesh.computeBoundingSphere();root.add(mesh)
 }
 return root
}
