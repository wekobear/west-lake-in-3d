// Low, arched West Lake pleasure boats. The covered mooring at B5 keeps its
// full Blender model. These small craft are scenery, not tracked traffic.
import * as T from 'three';

function skiff(cloth){
  const vs=[],cs=[];
  const vertex=(p,c)=>{vs.push(...p);cs.push(c.r,c.g,c.b)};
  function patch(fn,n,m,tint){
    const c=new T.Color(tint);
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=fn(i/n,j/m),b=fn((i+1)/n,j/m),d=fn(i/n,(j+1)/m),e=fn((i+1)/n,(j+1)/m);
      for(const p of [a,b,d,d,b,e])vertex(p,c);
    }
  }
  const wood=0x6a3822,rail=0xbc8654,oak=0x43281a;
  function rod(a,b,r,tint){
    const start=new T.Vector3(...a),axis=new T.Vector3(...b).sub(start);
    const u=new T.Vector3(0,1,0);
    if(Math.abs(axis.y)>.96*axis.length())u.set(1,0,0);
    u.cross(axis).normalize();const v=new T.Vector3().crossVectors(axis,u).normalize();
    patch((x,y)=>start.clone().addScaledVector(axis,x).addScaledVector(u,r*Math.cos(y*Math.PI*2))
      .addScaledVector(v,r*Math.sin(y*Math.PI*2)).toArray(),1,6,tint);
  }
  const shell=(u,v,side)=>{
    const k=2*u-1,w=1-.86*Math.pow(Math.abs(k),2.65);
    return [k*3.72,v*.68-.24+.23*k**4,side*(.54+.42*v)*w];
  };
  for(const side of [-1,1]){
    patch((u,v)=>shell(u,v*.85,side),22,2,wood);
    patch((u,v)=>shell(u,.85+v*.15,side),22,1,oak);
    for(let i=0;i<22;i++)rod(shell(i/22,1,side),shell((i+1)/22,1,side),.039,rail);
    for(const x of [-1.88,0,1.88])rod([x,.25,side*.8],[x,1.85,side*.86],.038,rail);
    for(const y of [.79,1.79])rod([-1.92,y,side*.84],[1.92,y,side*.84],.033,wood);
    rod([-2.95,.56,.5*side],[-4.9,.015,1.45*side],.04,oak);
  }
  patch((u,v)=>shell(u,.52,v*2-1),22,1,wood);
  for(const at of [0,.27,.56,.85])patch((u,v)=>shell(at+u*.15,.95,v*2-1),5,2,rail);
  for(const u of [0,1])patch((v,w)=>shell(u,v,w*2-1),1,1,wood);
  const canopy=(u,v)=>[4.38*(u-.5),1.81+.34*(1-(2*v-1)**2)-.04*Math.sin(u*Math.PI*2)**2,2.02*(v-.5)];
  patch(canopy,10,14,cloth);
  for(const side of [0,1]){
    patch((u,v)=>{const [x,y,z]=canopy(u,side);return [x,y-(.128+.032*Math.cos(u*16*Math.PI))*v,z]},48,1,cloth);
    for(let j=0;j<12;j++)rod(canopy(side,j/12),canopy(side,(j+1)/12),.025,0xf5e2b8);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vs,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cs,3));
  g.computeVertexNormals();
  return g;
}
export function skiffs(scene,reduced){
  // Circuits are entirely within the open water polygon, beyond the banks,
  // causeways and the three pagodas. x, north, radius, starting phase.
  const sites=[[570,1710,17,2.2],[603,1560,32,.8],[710,1500,74,1.9],[586,1320,79,.9],
    [-22,798,46,1.8],[72,840,40,1.5],[100,766,58,4],[42,-587,12,2.4],
    [-78,-689,51,1.1],[-126,-1194,24,1.7],[-60,-1258,51,1.3],[830,650,200,4],[850,1663,72,1.2]];
  const poses=sites.map(()=>new T.Object3D());
  const meshes=[0x234966,0x824027,0x526754].map((cloth,index)=>{
    const mesh=new T.InstancedMesh(skiff(cloth),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82}),Math.ceil(sites.length/3));
    mesh.count=sites.filter((_,i)=>i%3===index).length;
    mesh.name='湖上 · 画舫';mesh.frustumCulled=false;mesh.receiveShadow=true;
    scene.add(mesh);return mesh;
  });
  return time=>{
    if(reduced.matches)time=0;
    sites.forEach(([x,n,r,phase],i)=>{
      const t=phase+time*(.64+.07*(i%6))/r,c=Math.cos(t),s=Math.sin(t),p=poses[i];
      p.position.set(x+r*c,.028*Math.sin(1.3*time+phase),-n-r*s);
      p.rotation.set(.017*Math.sin(time*1.1+i),Math.atan2(c,-s),.006*Math.cos(i+time*1.76),'YXZ');
      p.updateMatrix();meshes[i%3].setMatrixAt(Math.floor(i/3),p.matrix);
    });
    for(const m of meshes)m.instanceMatrix.needsUpdate=true;
  };
}
