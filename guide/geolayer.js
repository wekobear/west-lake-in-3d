import * as T from 'three';
const url=name=>new URL('./geo/'+name,import.meta.url).href;
async function load(name){
  const res=await fetch(url(name));
  if(!res.ok)throw Error('地理资源缺失 '+name);
  return name.endsWith('.json')?res.json():new Float32Array(await res.arrayBuffer());
}
const clamp=T.MathUtils.clamp;
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'));
  const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
}
function triangles(rings){
  const [outer,...holes]=rings.map(r=>r.slice(0,-1).map(([x,n])=>new T.Vector2(x,n)));
  const flat=[outer,...holes].flat();
  return T.ShapeUtils.triangulateShape(outer,holes).flat().map(i=>flat[i]);
}
function coast(glb,shore,data){
  // Match the surveyed delta only. Preserve every other pond and inlet in
  // the original GLB. Patch land at 49 cm and cut newly wetted ground.
  const xyz=[];
  for(const rings of shore.loss){
    for(const {x,y} of triangles(rings))xyz.push(x,.49,-y);
    for(const ring of rings)for(let i=1;i<ring.length;i++){
      const [x,n]=ring[i-1],[u,v]=ring[i];
      xyz.push(x,-.29,-n,u,.49,-v,x,.49,-n,x,-.29,-n,u,-.29,-v,u,.49,-v);
    }
  }
  const strip=new T.BufferGeometry();
  strip.setAttribute('position',new T.Float32BufferAttribute(xyz,3));strip.computeVertexNormals();
  const land=new T.Mesh(strip,new T.MeshStandardMaterial({color:0x7c9051,roughness:1,side:T.DoubleSide}));
  land.name='小瀛洲 · 新岸';land.receiveShadow=true;glb.add(land);
  let water;
  glb.traverse(o=>{if(o.isMesh&&o.material.name.startsWith('湖水'))water=o});
  const g=water.geometry,old=g.getAttribute('position'),a=Array.from(old.array);
  const idx=g.index?Array.from(g.index.array):Array.from({length:old.count},(_,i)=>i);
  for(const rings of shore.gain)for(const {x,y} of triangles(rings)){
    idx.push(a.length/3);a.push(x,0,-y);
  }
  water.geometry=new T.BufferGeometry();
  water.geometry.setAttribute('position',new T.Float32BufferAttribute(a,3));water.geometry.setIndex(idx);
  data.water=shore.lake;
  const cut=texture(1536,1536,c=>{
    c.setTransform(3,0,0,-3,600,-420);
    c.fillStyle='white';
    for(const rings of shore.gain){
      c.beginPath();
      for(const ring of rings)ring.forEach(([x,n],i)=>i?c.lineTo(x,n):c.moveTo(x,n));
      c.fill('evenodd');
    }
  });
  cut.flipY=false;cut.generateMipmaps=false;cut.minFilter=T.LinearFilter;
  return cut;
}
function terrain(glb,geo,raw,map,cut,shade){
  let offset=0,count=0;
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=6;
  glb.traverse(o=>{
    if(!o.isMesh||!(/^(林带 |岸草 · 结缕草)/.test(o.material.name)))return;
    const g=o.geometry,attr=g.getAttribute('position');
    if(attr.count!==geo.ridge.counts[count])return;
    for(let i=0;i<attr.count;i++)attr.setY(i,attr.getY(i)+raw[offset++]);
    attr.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    const mat=new T.MeshStandardMaterial({name:o.material.name,roughness:1,side:T.DoubleSide});
    mat.customProgramCacheKey=()=> 'basin-albedo';
    const {corner,width,height}=geo.texture;
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,{surfaceTex:{value:map},wetCut:{value:cut},canopyShade:{value:shade},
        extent:{value:new T.Vector4(corner[0],corner[1],width,height)}});
      s.vertexShader='varying vec3 topo;\n'+s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        topo=(modelMatrix*vec4(position,1.)).xyz;
      `);
      s.fragmentShader='uniform sampler2D surfaceTex,wetCut,canopyShade;uniform vec4 extent;varying vec3 topo;\n'+s.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 pix=(topo.xz+vec2(-extent.x,extent.y))/extent.zw;
        vec2 hole=(topo.xz+vec2(200.,-140.))/512.;
        if(all(greaterThan(hole,vec2(0.)))&&all(lessThan(hole,vec2(1.)))&&texture2D(wetCut,hole).a>.48)discard;
        vec3 actual=texture2D(surfaceTex,vec2(pix.x,1.-pix.y)).rgb;
        float shade=texture2D(canopyShade,topo.xz/6400.+.5).a;
        float nearShore=1.-smoothstep(.58,1.4,topo.y);
        vec3 grass=mix(vec3(.115,.176,.058),vec3(.199,.252,.088),actual.g*3.);
        float mountain=smoothstep(15.,185.,topo.y);
        vec3 cover=mix(actual,grass,nearShore*.72)*(1.-.45*shade);
        diffuseColor.rgb=cover;
        totalEmissiveRadiance+=cover*mix(.16,.41,mountain)+vec3(.006,.012,.01);
      `);
    };
    o.material=mat;o.receiveShadow=true;
    count++;
  });
  if(count!==geo.ridge.counts.length||offset!==raw.length)throw Error('湖盆地形数据与底模不匹配');
}

// Projected, annotated facade ratio controls the amount of glazing.
// Real footprints are triangulated separately from their vertical skirt.
function skyline(city,palette){
  const pos=[],colors=[],uv=[],tint=new T.Color(),roof=new T.Color();
  function point(p,y,c,u,v){
    pos.push(p.x,y,-p.y);colors.push(c.r,c.g,c.b);uv.push(u,v);
  }
  let i=0;
  for(const [z,h,ring,scenic] of city){
    const pts=[];
    for(let j=0;j<ring.length;j+=2)pts.push(new T.Vector2(ring[j],ring[j+1]));
    const color=palette.walls[i%palette.walls.length];
    tint.setRGB(...color,T.SRGBColorSpace).multiplyScalar(.62+.3*((i*137)%127)/127);
    roof.copy(tint).multiplyScalar(h>20?.62:.33);
    if(scenic){
      roof.setRGB(.065,.079,.088);
      tint.lerp(new T.Color(0xe4dcd0),.54);
    }
    const top=z+h;
    const origin=pts.reduce((v,p)=>v.add(p),new T.Vector2()).divideScalar(pts.length);
    const edge=pts.map(p=>scenic?p.clone().sub(origin).setLength(p.distanceTo(origin)+.55).add(origin):p);
    const ridge=edge.map(p=>scenic?p.clone().lerp(origin,.36):p);
    for(const tri of T.ShapeUtils.triangulateShape(ridge,[]))for(const id of tri)point(ridge[id],top+(scenic?1.67:0),roof,-5,-5);
    if(scenic)for(let j=0;j<pts.length;j++){
      const k=(j+1)%pts.length;
      point(edge[j],top,roof,-5,-5);point(edge[k],top,roof,-5,-5);point(ridge[k],top+1.67,roof,-5,-5);
      point(edge[j],top,roof,-5,-5);point(ridge[k],top+1.67,roof,-5,-5);point(ridge[j],top+1.67,roof,-5,-5);
    }
    for(let j=0;j<pts.length;j++){
      const a=pts[j],b=pts[(j+1)%pts.length];
      const width=Math.max(1,Math.round(a.distanceTo(b)/3.65));
      const hi=Math.max(1,Math.round(h/3.3));
      point(a,z-4,tint,0,-1);point(b,z-4,tint,width,-1);point(b,top,tint,width,hi);
      point(a,z-4,tint,0,-1);point(b,top,tint,width,hi);point(a,top,tint,0,hi);
    }
    i++;
  }
  const g=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',pos,3],['color',colors,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    s.uniforms.pane={value:Math.sqrt(clamp(palette.windows,.15,.44))*.5};
    s.vertexShader='varying vec2 frontage;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfrontage=uv;');
    s.fragmentShader='varying vec2 frontage;uniform float pane;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(frontage.x>-.5){
        vec2 q=abs(fract(frontage)-.5),aa=clamp(fwidth(frontage),.005,.32);
        vec2 glass=1.-smoothstep(vec2(pane)-aa,vec2(pane)+aa,q);
        float fade=smoothstep(.20,.94,max(aa.x,aa.y)*3.);
        float screen=fract(sin(dot(floor(frontage),vec2(23.17,37.01)))*782.1);
        float mask=mix(glass.x*glass.y,.24,fade)*smoothstep(-.22,.02,frontage.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.082,.119)*(.65+.58*screen),mask);
        diffuseColor.rgb*=.81+.19*smoothstep(-1.,3.,frontage.y);
      }
    `);
  };
  const mesh=new T.Mesh(g,m);mesh.name='杭州 · 建筑轮廓与立面';
  mesh.receiveShadow=true;mesh.castShadow=true;return mesh;
}

// A layered crown: three radial branch planes and a shallow horizontal cap
// for the overhead view. Hue, azimuth and width vary per canopy sample.
function grove(raw){
  let seed=473;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const atlas=texture(256,256,c=>{
    c.strokeStyle='#443421';c.lineWidth=8;c.beginPath();c.moveTo(128,256);c.lineTo(126,80);c.stroke();
    for(let i=0;i<144;i++){
      const a=random()*6.283,r=Math.sqrt(random());
      const x=128+100*r*Math.cos(a),y=98+72*r*Math.sin(a);
      c.beginPath();c.moveTo(128,185);c.lineTo(x,y);c.lineWidth=1.2;c.stroke();
    }
    for(let i=0;i<280;i++){
      const angle=random()*6.283,r=Math.sqrt(random());
      const x=128+98*r*Math.cos(angle),y=99+74*r*Math.sin(angle),v=1-y/220;
      const lum=33+v*103+random()*48;
      for(let j=0;j<68;j++){
        const a=random()*6.283,l=random()*24,h=lum+random()*41-1.2*l*Math.sin(a);
        c.fillStyle='rgb('+h+','+(h+12)+','+(h*.86)+')';
        c.beginPath();c.ellipse(x+l*Math.cos(a),y+l*Math.sin(a),2+random()*4,2+random()*3,a,0,6.284);c.fill();
      }
    }
  });
  atlas.colorSpace=T.SRGBColorSpace;
  const pos=[],uv=[];
  for(let j=0;j<4;j++)for(const [u,v] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
    const a=j*Math.PI/3;
    if(j<3)pos.push((u*2-1)*Math.cos(a),v,(u*2-1)*Math.sin(a));
    else pos.push(u*2-1,.77,(v-.5)*2.65);
    uv.push(u,j<3?v:.22+v*.78);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  const mat=new T.MeshLambertMaterial({map:atlas,side:T.DoubleSide,alphaTest:.36,emissive:0x1b2917});
  const mesh=new T.InstancedMesh(g,mat,raw.length/6);mesh.name='西湖 · 林冠';
  const dummy=new T.Object3D(),color=new T.Color();
  const shade=texture(2048,2048,c=>{
    c.setTransform(.32,0,0,.32,1024,1024);
    for(let j=0;j<raw.length;j+=6){
      const [x,y,z,h,r,f]=raw.subarray(j,j+6);
      dummy.position.set(x,y,z);dummy.rotation.y=f*6.283;
      dummy.scale.set(r,h,r);dummy.updateMatrix();mesh.setMatrixAt(j/6,dummy.matrix);
      color.setRGB(.265+.23*f,.51+.19*f,.18+.08*f);
      mesh.setColorAt(j/6,color);
      c.fillStyle='rgba(0,0,0,.42)';c.beginPath();c.arc(x,z,r*1.35,0,6.284);c.fill();
      c.beginPath();c.arc(x,z,r*.75,0,6.284);c.fill();
    }
  });
  shade.flipY=false;
  mesh.computeBoundingSphere();return {mesh,shade};
}
export async function installGeo({scene,glb,data}){
  const [geo,raw,trees,city,flight,shore,map]=await Promise.all([
    ...['geo.json','ridge.bin','canopy.bin','city.json','flight.bin','shore.json'].map(load),
    new T.TextureLoader().loadAsync(url('forest.png'))
  ]);
  if(city.length!==geo.city.count||trees.length!==geo.canopy.total*6)throw Error('地理资产数量不匹配');
  const {mesh,shade}=grove(trees);
  terrain(glb,geo,raw,map,coast(glb,shore,data),shade);
  scene.add(mesh,skyline(city,geo.facades));
  const {corner:[west,north],size:[w,h],step}=geo.flight;
  if(flight.length!==w*h)throw Error('飞行高度不完整');
  function ground(x,n){
    const u=clamp((x-west)/step,0,w-1.001),v=clamp((north-n)/step,0,h-1.001);
    const a=Math.floor(u),b=Math.floor(v),i=a+w*b;
    const row=k=>T.MathUtils.lerp(flight[k],flight[k+1],u-a);
    return T.MathUtils.lerp(row(i),row(i+w),v-b);
  }
  return {ground,stats:{inputs:geo.sources.length,ridge:geo.ridge.changed_05m,trees:mesh.count,city:city.length,
    shore:geo.shore,facades:geo.facades.annotated}};
}
