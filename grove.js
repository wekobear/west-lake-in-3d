import {binary} from './net.js';
import * as T from 'three';
// Each intermediate mesh is a decimation of the corresponding evaluated Blender
// plant. Coordinates stay in metres. Never draw an intermediate over the full tree.
const near=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,emissive:new T.Color(.012,.021,.009)});
const far=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
let load;
async function banks(){
 if(!load)load=binary('./crowns.bin').then(ab=>{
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
 if(code%4===0)geo.computeVertexNormals();
 geo.computeBoundingSphere();
 return geo
}
export function standDistance(id){
 return (id===349||id>=387&&id<=389)?148:(id>=11&&id<=24)?655:0
}
export async function grove(model,trs,skip,eye,aim){
 const data=await banks(),batches=new Map(),wood=new T.Group(),m=new T.Matrix4(),tint=new T.Color();
 let count=0,total=0;
 for (const [id,j,c,at,n,x,y,z] of model.items){
  if(!data.index.has(id*4))continue;
  const shrub=id===349||id>=387||id===186||id===187;
  const range=n===1?(shrub?172:1700):standDistance(id);
  for(let j=at;j<at+n;j++){
   if(skip.has(j))continue;
   let X=n===1?x:trs[j*16+12],Z=n===1?z:trs[j*16+14];
   const dist=Math.min(Math.hypot(eye.x-X,eye.z-Z),Math.hypot(aim.x-X,aim.z-Z));
   if(dist>range)continue;
   const u=shrub?dist*1.65:dist;
   const level=n===1?(u<47?0:u<130?1:u<335?2:3):(u<21?0:u<60?1:u<140?2:3),code=id*4+level;
   let list=batches.get(code);if(!list)batches.set(code,list=[]);
   list.push(j)
  }
 }
 for(const [code,indices] of batches){
  const geom=unpack(data,code),fine=code%4===0;
  const b=new T.InstancedMesh(geom,fine?near:far,indices.length);
  b.castShadow=b.receiveShadow=fine;b.name='原址树木 '+Math.floor(code/4);
  indices.forEach((i,n)=>{
   b.setMatrixAt(n,m.fromArray(trs,i*16));let v=Math.sin(i*45.092)*.12+Math.sin(i*2.173)*.15;
   b.setColorAt(n,tint.setRGB(.90+v,1.02+v*.82,.98+v*.6))
  });
  b.computeBoundingSphere();wood.add(b);total+=geom.attributes.position.count/3*indices.length;count+=indices.length
 }
 wood.name='近岸植被';wood.userData={count,total};return wood
}
