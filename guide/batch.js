// Three.js r160. Call once after setting terrain colors in ThreeView.loadGLB.
// Static guide only. Existing mesh objects are retained for exact CPU hit tests,
// labels, and scene queries. Only the render pass uses instanced geometry.
import {InterleavedBuffer,InterleavedBufferAttribute,Box3, BufferAttribute, BufferGeometry, Sphere, InstancedMesh, Matrix4, Vector3} from 'three';

export function batchGuide(root, size=64) {
  if (root.userData.batched) return root.userData.batched;
  root.updateWorldMatrix(true, true);
  const inv=new Matrix4().copy(root.matrixWorld).invert();
  const groups=new Map();
  let original=0, replaced=0, batches=0;
  root.traverseVisible(o=>{
    if(!o.isMesh) return;
    original++;
    if (o.isSkinnedMesh || o.isInstancedMesh || o.children.length ||
        o.morphTargetInfluences || o.matrixWorld.determinant()<=0 ||
        Array.isArray(o.material) || o.material.transparent) return;
    const local=new Matrix4().multiplyMatrices(inv,o.matrixWorld);
    const pos=new Vector3().setFromMatrixPosition(local);
    const key=[o.geometry.id,o.material.id,Math.floor(pos.x/size),Math.floor(pos.z/size),o.layers.mask,o.renderOrder].join('/');
    if(!groups.has(key)) groups.set(key,[]);
    groups.get(key).push({o,local});
  });
  for(const group of groups.values()){
    if(group.length<3)continue;
    const src=group[0].o;
    const b=new InstancedMesh(src.geometry,src.material,group.length);
    b.name='同位实例 '+src.name;
    b.layers.mask=src.layers.mask;
    b.renderOrder=src.renderOrder;
    b.position.setFromMatrixPosition(group[0].local);
    const origin=new Matrix4().makeTranslation(-b.position.x,-b.position.y,-b.position.z);
    const tmp=new Matrix4();
    for(let i=0;i<group.length;i++){
      const {o,local}=group[i];
      b.setMatrixAt(i,tmp.multiplyMatrices(origin,local));
      o.visible=false;
    }
    b.instanceMatrix.needsUpdate=true;
    b.computeBoundingSphere();
    // The source geometry remains in the scene and handles ray casting exactly.
    b.raycast=()=>{};
    root.add(b);
    replaced+=group.length;batches++;
  }
  root.updateWorldMatrix(true,true);
  return root.userData.batched={original,replaced,batches,after:original-replaced+batches};
}

// The two long causeway chains span 150 and 830 m. Split only their indices by
// local easting so the camera and its mirror can cull links behind the eye.
// Geometry in already resident pages shares the catalog's vertex buffers.
// Worker pages arrive with local vertices and retain the same placements.
const strips=new WeakMap();
export async function unpackStrips(parts,checkpoint){
 const chunks=[];
 for(const {pos,normal,tex,local,min,max} of parts){
  await checkpoint();
  const g=new BufferGeometry();
  g.setAttribute('position',new BufferAttribute(new Float32Array(pos.buffer),3));
  const packed=new InterleavedBuffer(new Int8Array(normal.buffer),4);
  g.setAttribute('normal',new InterleavedBufferAttribute(packed,3,0,true));
  if(tex)g.setAttribute('uv',new BufferAttribute(new Float32Array(tex.buffer),2));
  g.setIndex(new BufferAttribute(local,1));
  g.boundingBox=new Box3(new Vector3(...min),new Vector3(...max));
  g.boundingSphere=g.boundingBox.getBoundingSphere(new Sphere());
  g.userData.strip=true;chunks.push(g)
 }
 return chunks
}
export async function chainStrips(geometry,checkpoint){
 if(geometry.userData.strip)return [geometry];
 if(strips.has(geometry))return strips.get(geometry);
 const xyz=geometry.attributes.position,src=geometry.index.array;
 const groups=new Map(),p=new Vector3();
 for(let i=0;i<src.length;i+=3){
  if(i%24576===0)await checkpoint();
  const key=Math.floor(xyz.getX(src[i])/18);
  let part=groups.get(key);
  if(!part){part={size:0,box:new Box3()};groups.set(key,part)}
  part.size+=3;
 }
 for(const part of groups.values()){
  part.indices=new src.constructor(part.size);
  part.size=0;
 }
 for(let i=0;i<src.length;i+=3){
  if(i%24576===0)await checkpoint();
  const part=groups.get(Math.floor(xyz.getX(src[i])/18));
  for(let j=i;j<i+3;j++){
   part.indices[part.size++]=src[j];
   part.box.expandByPoint(p.fromBufferAttribute(xyz,src[j]));
  }
 }
 const chunks=[];
 for(const {indices,box} of groups.values()){
  const g=new BufferGeometry();
  for(const [name,attr] of Object.entries(geometry.attributes))g.setAttribute(name,attr);
  g.setIndex(new BufferAttribute(indices,1));
  g.boundingBox=box;g.boundingSphere=box.getBoundingSphere(new Sphere());
  chunks.push(g);
 }
 geometry.addEventListener('dispose',()=>{for(const g of chunks)g.dispose();strips.delete(geometry)});
 strips.set(geometry,chunks);
 return chunks;
}
