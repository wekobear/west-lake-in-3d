// Three.js r160. Call once after setting terrain colors in ThreeView.loadGLB.
// Static guide only. Existing mesh objects are retained for exact CPU hit tests,
// labels, and scene queries. Only the render pass uses instanced geometry.
import {InstancedMesh, Matrix4, Vector3} from 'three';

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
