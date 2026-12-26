// Local details in metres. Original Blender transforms and the four existing
// tree resolutions are reduced to the species used here by craft/bake.py.
import * as T from 'three';
import {sunlight} from './sky.js';

const V=T.Vector3, pi=Math.PI;
const willow=id=>id===143||id===145||id===147;
function generator(n) {
  return (a=0,b=1)=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return a+(b-a)*n/4294967296};
}
async function read(name,type) {
  const r=await fetch(new URL('./craft/'+name,import.meta.url));
  if(!r.ok)throw Error(name+' '+r.status);
  return r[type]();
}
function grainTexture(){
  const random=generator(1791), bytes=new Uint8Array(256*256*4);
  for(let i=0;i<bytes.length;i+=4){
    bytes[i]=random(0,256);bytes[i+1]=random(0,256);bytes[i+2]=random(0,256);bytes[i+3]=255;
  }
  const map=new T.DataTexture(bytes,256,256);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.minFilter=T.LinearMipMapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}
function paving(kind,grain){
  const slab=kind==='slab', edge=kind==='edge';
  const m=new T.MeshStandardMaterial({color:slab?0xb2a898:edge?0x908b7e:0x676562,roughness:slab?.76:.89});
  m.name='堤岸 · '+kind;
  m.customProgramCacheKey=()=>m.name;
  m.onBeforeCompile=s=>{
    s.uniforms.grit={value:grain};
    s.vertexShader='varying vec3 craftPoint;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 wp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        wp=instanceMatrix*wp;
      #endif
      craftPoint=(modelMatrix*wp).xyz;
    `);
    s.fragmentShader='varying vec3 craftPoint;uniform sampler2D grit;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=craftPoint.xz${edge?'+craftPoint.y*vec2(.61,.79)':''};
      vec2 fine=p*.48;
      vec3 silt=texture2D(grit,fine).rgb-.5;
      vec3 grain=texture2D(grit,p*.057).rgb-.5;
      vec3 water=texture2D(grit,p*.005).rgb-.5;
      vec3 age=texture2D(grit,p*.00064).rgb-.5;
      float stoneMark=smoothstep(.10,.43,age.x+.5*age.y+.34*water.z+.23*grain.x);
      diffuseColor.rgb*=1.+dot(silt,vec3(.48,.34,.21))+.24*grain.x+.11*water.y+.16*age.z;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.76,.78,.81),stoneMark);
      ${slab?`
      vec2 course=mat2(.60,.80,-.80,.60)*p/vec2(1.0,.505);
      course.x+=.5*mod(floor(course.y),2.);
      vec2 border=.5-abs(fract(course)-.5);
      vec2 joint=1.-smoothstep(vec2(.004),vec2(.012)+fwidth(course)*.55,border);
      float visible=1.-smoothstep(.06,.32,max(fwidth(course.x),fwidth(course.y)));
      float gap=max(joint.x,joint.y)*visible;
      float variance=texture2D(grit,(floor(course)+.5)/256.).g;
      diffuseColor.rgb*=1.+visible*(.21*(variance-.5)-gap*.59);
      ` : ''}
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.07*water.z-.16*stoneMark,.55,.99);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3(silt.xy*.14+grain.yz*.025,0.));
    `);
  };
  return m;
}

// Rasterise a single small spray of willow leaves; its support is a curved
// hanging ribbon attached to an actual crown, independent of camera direction.
function willowMap(){
  const c=document.createElement('canvas');c.width=512;c.height=1024;
  const ctx=c.getContext('2d'),random=generator(332);
  ctx.lineCap='round';
  for(let i=0;i<10;i++){
    const h=random(630,1010), end=random(-185,185), bend=random(-54,54), phase=random(0,pi*2);
    let x=256,y=1;
    for(let k=0;k<46;k++){
      const t=(k+1)/46;
      const u=256+end*(1-(1-t)**2)+bend*Math.sin(t*pi)+10*(Math.sin(phase+t*8)-Math.sin(phase)),v=t*h;
      ctx.strokeStyle='#8a9142';ctx.lineWidth=2.3-1.15*t;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
      x=u;y=v;
      ctx.save();ctx.translate(x,y);ctx.rotate((k%2?-1:1)*random(.22,1.09)-end*.0011);
      const w=random(3.2,8.6),l=random(26,64)*(1-.24*t);
      ctx.fillStyle=['#c3cb66','#9bb247','#869733','#90aa3d','#adbc55','#677f36','#597632'][Math.floor(random(0,7))];
      ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-w,l*.4,-w*.65,l*.52,w*.75,l);
      ctx.quadraticCurveTo(w,l*.25,0,0);ctx.fill();ctx.restore();
    }
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return map;
}
function springs(geo,id){
  const random=generator(id*911),pos=geo.attributes.position,col=geo.attributes.color;
  const pts=[],uv=[],inds=[],anchors=[];
  for(let i=0;i<pos.count;i+=3){
    if(col.getY(i)<=col.getX(i))continue;
    const a=new V().fromBufferAttribute(pos,i);
    if(a.y>3.3&&a.y<6.55&&Math.hypot(a.x,a.z)>1.75)anchors.push(a);
  }
  const accepted=[];
  for(let j=0;j<500&&accepted.length<122&&anchors.length;j++){
    const a=anchors[Math.floor(random(0,anchors.length))];
    if(accepted.some(pt=>pt.distanceToSquared(a)<.31))continue;
    accepted.push(a);
    const start=pts.length/3,angle=Math.atan2(a.z,a.x)+random(-1.2,1.2);
    const width=random(.25,.53),len=Math.min(a.y-.85,random(1.05,3.15)),bend=random(.14,.78);
    for(let i=0;i<=4;i++){
      const f=i/4,r=bend*(2*f-f*f),turn=angle+f*.87;
      for(const side of [-1,1]){
        pts.push(a.x+r*Math.cos(angle)-side*width*Math.sin(turn),a.y-f*len,a.z+r*Math.sin(angle)+side*width*Math.cos(turn));
        uv.push(side===-1?0:1,1-f);
      }
      const n=start+2*i;
      if(i)inds.push(n-2,n,n+1,n-2,n+1,n-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(inds);g.computeVertexNormals();
  return g;
}
function treeMaterial(clock,grain,pendant){
  const m=new T.MeshLambertMaterial({
    vertexColors:!pendant, side:T.DoubleSide, alphaTest:pendant?.29:.26, map:pendant?willowMap():leaves()
  });
  m.name=pendant?'堤岸 · 拂水垂丝':'堤岸 · 桃柳与香樟';
  m.alphaToCoverage=true;
  m.customProgramCacheKey=()=>m.name;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{breeze:clock,bark:{value:grain},sunCraft:sunlight});
    s.vertexShader='uniform float breeze; varying vec3 branch; varying vec3 worldPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 origin=instanceMatrix[3].xyz;
      branch=position;
      float gust=sin(breeze*1.06+.2*origin.x+.25*origin.z)+.27*sin(breeze*2.7+position.y+origin.z*.62);
      float strength=${pendant?'(.015+.11*(1.-uv.y))':'smoothstep(1.,5.,position.y)*.018'};
      transformed.xz+=strength*vec2(gust,cos(breeze*.91+.4*origin.z+.7*position.x));
      worldPoint=(instanceMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader='uniform sampler2D bark;uniform vec3 sunCraft;varying vec3 branch;varying vec3 worldPoint;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb/=max(.45,diffuseColor.a);
      float isLeaf=${pendant?'1.':'smoothstep(.001,.012,diffuseColor.g-diffuseColor.r)'};
      float nearEye=length(worldPoint-cameraPosition);
      if(isLeaf>.5 && nearEye<.94) discard;
      vec2 barkUV=vec2(worldPoint.x+.621*worldPoint.z,worldPoint.y);
      vec3 coarse=texture2D(bark,barkUV*vec2(.051,.012)).rgb-.5;
      vec3 fine=texture2D(bark,barkUV*vec2(.41,.046)+.005*coarse.rg).rgb-.5;
      float ridges=1.+.72*fine.r+.51*coarse.g+.21*coarse.b;
      float ao=.5+.5*smoothstep(.0,.6,branch.y);
      diffuseColor.rgb*=mix(vec3(1.24,1.15,1.16)*ao*ridges,vec3(${pendant?'.58,.64,.61':'1.57,1.58,1.73'}),isLeaf);
      float tall=smoothstep(.5,7.6,branch.y);
      diffuseColor.rgb*=mix(1.,.75+.43*tall,isLeaf);
    `).replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float glow=pow(max(0.,dot(normalize(worldPoint-cameraPosition),sunCraft)),3.);
      reflectedLight.indirectDiffuse+=isLeaf*(.17+.36*glow)*diffuseColor.rgb*vec3(1.08,1.,.46);
    `);
  };
  return m;
}
// Each R62 polygon was a simplified representative of a foliage cluster.
// Recover its axis, span and surface normal, then form small two-sided sprays.
// Keep the original branch wood unchanged, including its position in the LOD.
function sprays(p,c,id,level){
  const out=new Float32Array(p.length*2),tint=new Float32Array(p.length*2),uv=new Float32Array(p.length/3*4);
  const rng=generator(11*id+level),a=new V(),b=new V(),d=new V(),u=new V(),v=new V(),mean=new V(),n=new V();
  const corners=[[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]];
  let at=0;
  for(let k=0;k<p.length;k+=9){
    if(c[k+1]<=c[k]){
      for(let j=0;j<9;j++) { out[at]=p[k+j];tint[at++]=c[k+j] }
      continue;
    }
    if(rng()<[.43,.36,.27,.45][level])continue;
    a.fromArray(p,k);b.fromArray(p,k+3);d.fromArray(p,k+6);
    mean.copy(a).add(b).add(d).multiplyScalar(1/3);
    const x=b.distanceToSquared(a),y=d.distanceToSquared(b),z=a.distanceToSquared(d);
    if(x>=y&&x>=z)u.subVectors(b,a);
    else if(y>=x&&y>=z)u.subVectors(d,b);
    else u.subVectors(a,d);
    n.crossVectors(d.sub(a),b.sub(a));v.crossVectors(n,u);
    const span=Math.sqrt(Math.max(x,y,z)),density=level<1?1:level===1?1.09:1.22;
    if(willow(id)?u.y>0:u.dot(mean)<0)u.negate();
    const row=level>0?2:willow(id)?0:1,col=rng()<.5?0:1;
    v.setLength((row===0?.42:row===1?.78:.93)*span*density);
    u.multiplyScalar(1.10*density);
    for(const [r,t] of corners){
      const x=r-.5,y=t-.5;
      uv[at/3*2]=(col+r)/2;uv[at/3*2+1]=(row+t)/3;
      out[at]=mean.x+x*v.x+y*u.x;tint[at++]=c[k];
      out[at]=mean.y+x*v.y+y*u.y;tint[at++]=c[k+1];
      out[at]=mean.z+x*v.z+y*u.z;tint[at++]=c[k+2];
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(out.subarray(0,at),3));
  g.setAttribute('color',new T.BufferAttribute(tint.subarray(0,at),3));
  g.setAttribute('uv',new T.BufferAttribute(uv.subarray(0,at/3*2),2));
  g.computeVertexNormals();return g;
}

// Draw curved blades, a pale midrib, petioles and secondary branches in a
// shared mask. The mip chain preserves canopy coverage on oblique views.
function leaves(){
  const side=384,atlas=document.createElement('canvas');
  atlas.width=side*2;atlas.height=side*3;
  const ctx=atlas.getContext('2d'),rng=generator(4927);
  const ink=t=>'rgb('+t+','+t+','+Math.floor(t*.93)+')';
  const stroke=(x,y,u,v,weight,color)=>{
    ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  };
  function leaf(x,y,angle,len,w){
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const tone=Math.floor(rng(143,255)),bend=w*rng(-.7,.7);
    ctx.fillStyle=ink(tone);ctx.beginPath();ctx.moveTo(0,0);
    ctx.bezierCurveTo(w*.85,-.13*len,w*.56+bend,-.65*len,bend,-len);
    ctx.quadraticCurveTo(-w+bend*.44,-.35*len,0,0);
    ctx.fill();ctx.fillStyle=ink(Math.floor(tone*.89));ctx.beginPath();ctx.moveTo(0,0);
    ctx.quadraticCurveTo(bend*.46,-.4*len,bend,-len);
    ctx.quadraticCurveTo(-w+bend*.44,-.35*len,0,0);ctx.fill();
    stroke(0,0,bend*.83,-len*.83,w*.035,ink(243));ctx.restore();
  }
  for(let row=0;row<3;row++)for(let i=0;i<2;i++){
    ctx.save();ctx.translate(side*i,side*(3-row));ctx.scale(side/400,side/400);
    ctx.beginPath();ctx.rect(3,-397,394,394);ctx.clip();
    const lean=i===0?-1:1,steps=row===0?9:row===1?14:22;
    const main=k=>[200+lean*(33*Math.sin(k*.15)+18*k/steps),-25-k*281/steps];
    for(let k=0;k<steps;k++){
      const [x,y]=main(k),[u,v]=main(k+1),sign=k%2===0?1:-1;
      stroke(x,y,u,v,4-2*k/steps,ink(166));
      if(row===0)leaf(x,y,sign*rng(.37,1.33),rng(118,178),rng(29,54));
      else {
        const ex=x+sign*rng(66,118),ey=y-rng(19,47);
        stroke(x,y,ex,ey,2.6,ink(152));
        const total=row===1?5:9;
        for(let j=1;j<=total;j++){
          const t=j/total,w=row===1?rng(24,51):rng(16,36);
          leaf(x+(ex-x)*t,y+(ey-y)*t,sign*(j%2?rng(.1,1.06):rng(1.2,2.4)),w*rng(1.52,2.23),w);
        }
      }
    }
    leaf(...main(steps),.24*lean,87,row===0?34:49);
    ctx.restore();
  }
  // UV (0,0) is a tiny opaque texel for the woody triangles.
  ctx.fillStyle='#fff';ctx.fillRect(0,atlas.height-8,8,8);
  const map=new T.CanvasTexture(atlas);
  map.anisotropy=2;
  return map;
}

function bank(bytes) {
  const view=new DataView(bytes),lookup=new Map();
  for(let i=0;i<bytes.byteLength;){
    const id=view.getUint32(i,true),level=view.getUint32(i+4,true),n=view.getUint32(i+8,true),scale=view.getFloat32(i+12,true); i+=16;
    const p=new Float32Array(n*3),c=new Float32Array(n*3);
    for(let v=0;v<n;v++,i+=10)for(let j=0;j<3;j++){
      p[3*v+j]=scale*view.getInt16(i+2*j,true);
      c[3*v+j]=view.getUint8(i+6+j)/1020;
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('color',new T.BufferAttribute(c,3));
    g.computeVertexNormals();
    lookup.set(id*5+level,sprays(p,c,id,level));
    if(level===0&&willow(id))lookup.set(id*5+4,springs(g,id));
  }
  return lookup;
}

// Retain all 2622 shrub proxies. Each bush in the archived proxy mesh uses
// 12 contiguous vertices and 18 faces; each full tree lobe uses 18 and 32.
// The original landscape also includes 2622 plants without a stem transform.
// Keep each one's size and location using its proxy bounds. Near the visitor
// these share the main banks, at range they occupy six triangles apiece.
function woodland(){
  const cvs=document.createElement('canvas');cvs.width=cvs.height=512;
  const ctx=cvs.getContext('2d'),rng=generator(3319);
  ctx.lineCap='round';
  for(let i=0;i<43;i++){
    const a=rng(0,2*pi),r=Math.sqrt(rng());
    const x=256+171*r*Math.sin(a),y=211+144*r*Math.cos(a);
    ctx.beginPath();ctx.moveTo(256,512);ctx.bezierCurveTo(226,392,251,387,x,y);
    ctx.lineWidth=rng(3,9);ctx.strokeStyle='#36261d';ctx.stroke();
  }
  const points=[];
  for(let i=0;i<161;i++){
    const a=rng(0,2*pi),r=Math.sqrt(rng());
    const x=256+178*r*Math.sin(a),y=213+149*r*Math.cos(a);
    points.push([x,y,rng(23,67)]);
  }
  points.sort((a,b)=>b[1]-a[1]);
  for(const [u,v,size] of points){
    const hue=rng(80,109),h=rng(.8,1.21);
    for(let i=0;i<156;i++){
      const a=rng(0,2*pi),r=size*Math.sqrt(rng());
      const x=u+r*Math.sin(a),y=v+r*Math.cos(a);
      const l=(31-11*y/390-8*(y-v)/size)*rng(.7,1.15)*h;
      ctx.fillStyle='hsl('+hue+',31%,'+l+'%)';
      ctx.beginPath();ctx.ellipse(x,y,rng(4,11),rng(3,7),a,0,pi*2);ctx.fill();
    }
  }
  const pos=[],uv=[];
  for(let i=0;i<3;i++){
    const a=pi*i/3,c=Math.cos(a),s=Math.sin(a);
    for(const [u,v] of [[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]]){
      const x=u-.5,y=v,z=.32*(v-.4)*(i===1?-1:1);
      pos.push(x*c-z*s,y,x*s+z*c);uv.push(u,v);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const map=new T.CanvasTexture(cvs);map.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshLambertMaterial({map,alphaTest:.26,side:T.DoubleSide,emissive:0x35482d});
  return {g,m};
}

function prune(root,rows){
  let removed=0,bushes=0;
  root.traverse(o=>{
    const name=o.userData.name||o.name;
    if(/^南阶 · (内坡冠层|夹道乔木)/.test(name)&&o.parent===root){
      const yaw=new T.Euler().setFromQuaternion(o.quaternion,'YXZ').y;
      rows.push([...o.position.toArray(),rows.length%2?161:159,o.scale.x,yaw,o.scale.y*(name.includes('内坡')?1.22:1)]);
      o.visible=false;removed++;return;
    }
    if(/^映波 · (路肩柳|临水桃)/.test(name)&&o.parent===root){
      const yaw=new T.Euler().setFromQuaternion(o.quaternion,'YXZ').y;
      const id=name.includes('路肩柳')?[143,145,147][rows.length%3]:[144,146][rows.length%2];
      rows.push([...o.position.toArray(),id,o.scale.x,yaw,o.scale.y]);
      o.visible=false;removed++;return;
    }
    if(!o.isMesh)return;
    if(/^白堤 · 外露根皮|^(柳皮|桃木)$/.test(o.material.name))o.material.color.setHex(0x513b2b);
    if(o.material.name==='树干' && o.geometry.attributes.position.count===7860){
      o.visible=false;removed+=786;return;
    }
    if(!/^冠色 [012]$/.test(o.material.name))return;
    const g=o.geometry,idx=g.index.array,bounds=new T.Box3(),pt=new V(),center=new V(),size=new V();
    let i=0;
    while(i<idx.length){
      const a=i,first=idx[i],count=idx[i+2]-first===7?32:18;
      i+=count*3;
      if(count===18){
        bounds.makeEmpty();
        for(let k=a;k<i;k++)bounds.expandByPoint(pt.fromBufferAttribute(g.attributes.position,idx[k]));
        bounds.getCenter(center);bounds.getSize(size);
        const ground=Math.max(.32,bounds.min.y);
        const h=Math.max(.4,bounds.max.y-ground);
        rows.push([center.x,ground,center.z,bushes%2?159:161,size.x/9.9,bushes*2.39996,h/9,true]);
        bushes++;
      }
    }
    o.visible=false;
  });
  return {removed,bushes};
}

// All lengths are measured along the Blender paths, including bridge spans.
// With north along -Z, the left normal is (-sin a, 0, -cos a).
function road(path,bridges){
  const legs=[];let length=0;
  for(let i=1;i<path.length;i++){
    const [x,n]=path[i-1],[u,v]=path[i],d=Math.hypot(u-x,v-n),a=Math.atan2(v-n,u-x);
    const bridge=bridges.some(([,bx,bn])=>Math.hypot(bx-(u+x)/2,bn-(n+v)/2)<2);
    legs.push({x,n,d,a,s:length,bridge});length+=d;
  }
  function at(s,r){
    const p=legs.find(p=>p.s+p.d>=s)||legs[legs.length-1],t=s-p.s,c=Math.cos(p.a),b=Math.sin(p.a);
    return [p.x+t*c-b*r,-p.n-t*b-c*r,p.a];
  }
  return {legs,at};
}
const up=new V(0,1,0);
function pose(x,y,z,a,w=1,h=w,d=w){
  return new T.Matrix4().compose(new V(x,y,z),new T.Quaternion().setFromAxisAngle(up,a),new V(w,h,d));
}

function blades(rnd){
  const pos=[],cols=[],idx=[];
  for(let i=0;i<26;i++){
    const a=rnd(0,2*pi),s=Math.sin(a),c=Math.cos(a),h=rnd(.1,.37),r=rnd(.005,.17),w=rnd(.004,.013),bend=rnd(.02,.23);
    const k=pos.length/3,tint=new T.Color().setHSL(rnd(.175,.258),rnd(.35,.6),rnd(.10,.28));
    for(let t of [0,.61,1]){
      const rad=r+t*t*bend;
      for(let sign of (t===1?[0]:[-1,1])){
        pos.push(rad*c+w*s*sign,t*h,rad*s-w*c*sign);
        cols.push(...tint.clone().multiplyScalar(.19+.96*t).toArray());
      }
    }
    idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
}

// Contact darkening under trunks. Fade to transparent within the root spread,
// before reaching the hardscape or water, and retain the DSM's original UVs.
function rootShadow(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d'),fade=ctx.createRadialGradient(64,64,5,64,64,64);
  for(const [t,a] of [[0,.84],[.16,.52],[.36,.29],[.67,.12],[1,0]])fade.addColorStop(t,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,color:0x211908,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}

function verge(data,grain,make,trees,sedges){
  const rnd=generator(704),bai=road(data.bai,data.bridges),su=road(data.su,data.bridges);
  const edge=paving('edge',grain),iron=new T.MeshStandardMaterial({color:0x332f26,metalness:.42,roughness:.52});
  const glass=new T.MeshStandardMaterial({color:0xf5ebcd,emissive:0x574323});
  const items=[],groups=[];
  function batch(geo,mat,distance,casts=true){
    const rows=[];
    groups.push(()=>{
      const mesh=make(geo,mat,rows.length,casts);
      items.push({mesh,rows,r2:distance**2});
    });
    return (x,y,z,a,w,h,d)=>rows.push({x,y,z,m:pose(x,y,z,a,w,h,d)});
  }
  const box=new T.BoxGeometry(),block=batch(box,edge,240),cap=batch(box,iron,520),lamp=batch(box,glass,520);
  const rod=batch(new T.CylinderGeometry(.74,1,1,10),iron,520);
  const arc=new T.CatmullRomCurve3(Array.from({length:9},(_,i)=>new V((i/8-.5)*2.7,-Math.sin(i*pi/8)*.22,0)));
  const wire=batch(new T.TubeGeometry(arc,8,.012,4,false),iron,104);
  const tuft=batch(blades(rnd),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),41,false);
  const contact=batch(new T.PlaneGeometry().rotateX(-pi/2),rootShadow(),110,false);
  for(const [x,y,z,id,s,a] of trees){
    if(y<.31||y>.50)continue;
    if(s<.43){
      if(z>510&&z<555&&x>-76&&x<0){
        contact(x,.517,z,a,1.34,1,1.03);
        for(let k=0;k<8;k++)tuft(x+rnd(-.19,.19),.49,z+rnd(-.19,.19),a+k,1,rnd(.42,.83),1);
      }
      continue;
    }
    contact(x,.518,z,a,3.88*s,1,3.54*s);
    for(let j=0;j<21;j++){
      const theta=rnd(0,pi*2),r=rnd(.22,1.02)*s;
      tuft(x+Math.cos(theta)*r,.49,z+Math.sin(theta)*r,theta,rnd(.71,1.36),rnd(.4,1.05),rnd(.67,1.12));
    }
  }
  const boulder=batch(new T.IcosahedronGeometry(1,1),edge,94);
  for(const [x,z] of sedges){
    if(z>0){
      const scale=rnd(.14,.43);
      if(rnd()>.4)boulder(x,.46,z,rnd(0,pi),scale,.48*scale,rnd(.6,1.19)*scale);
      contact(x,.516,z,0,1.18,1,.86);
      for(let j=0;j<5;j++)tuft(x+rnd(-.18,.18),.49,z+rnd(-.18,.18),rnd(0,pi*2),1,rnd(.68,1.84),1);
    }
    for(let k=0;k<4;k++)tuft(x+rnd(-.12,.12),.48,z+rnd(-.12,.12),rnd(0,2*pi),rnd(.92,1.27),rnd(.71,1.65),rnd(.95,1.28));
  }
  for(const line of [bai,su]){
    const white=line===bai;
    for(const {s,d,bridge} of line.legs){
      if(bridge||(white&&(s<154||s>1000)))continue;
      for(const side of [-1,1]){
        const n=Math.ceil(d/1.36),step=d/n;
        for(let j=0;j<n;j++){
          const [x,z,a]=line.at(s+step*(j+.5),side*(white?4.42:3.15));
          block(x,.541,z,a,step-.008,.184,white?.24:.20);
        }
        for(let t=s+.3;t<s+d-.25;t+=rnd(.29,1.42)){
          const r=rnd(.25,1.7)+(white?4.39:3.12);
          for(let j=0,n=rnd(1,5);j<n;j++){
            const [x,z]=line.at(t+rnd(-.22,.22),side*(r+rnd(-.095,.095)));
            tuft(x,.494,z,rnd(0,pi*2),rnd(.79,1.32),rnd(.36,1.13),rnd(.7,1.18));
          }
        }
      }
    }
  }
  for(const [lo,hi] of [[168,442],[582,981]])for(const side of [-1,1]){
    for(let s=lo+.58;s<hi;s+=1.16){
      const [x,z,a]=bai.at(s,side*14.86);
      block(x,.326,z,a,1.148,.573,.334);
    }
    for(const off of [4.89,11.81]){
      let prev;
      for(let i=lo;i<hi;i+=2.7){
        const [x,z,a]=bai.at(i,side*off);
        block(x,.79,z,a,.142,.57,.142);block(x,1.034,z,a,.163,.08,.163);
        if(prev){
          const [X,Z]=prev,dx=x-X,dz=z-Z;
          wire((x+X)/2,.988,(z+Z)/2,Math.atan2(-dz,dx),Math.hypot(dx,dz)/2.7,1,1);
        }
        prev=[x,z];
      }
    }
    for(let s=lo+9;s<hi-6;s+=52){
      const [x,z,a]=bai.at(s,side*4.92);
      rod(x,2.56,z,a,.069,4.12,.069);rod(x,.75,z,a,.16,.5,.16);
      cap(x,4.65,z,a,.39,.09,.39);cap(x,5.31,z,a,.47,.10,.47);
      cap(x,5.39,z,a,.31,.075,.31);
      lamp(x,4.975,z,a,.30,.59,.30);
      for(const r of [-.16,.16])for(const t of [-.16,.16]){
        const [X,Z]=bai.at(s+t,side*4.92+r);
        cap(X,4.975,Z,a,.037,.66,.037);
      }
    }
  }
  for(const init of groups)init();
  return p=>{
    for(const {mesh,rows,r2} of items){
      for(const {x,y,z,m} of rows){
        if((p.x-x)**2+(p.z-z)**2+(p.y-y)**2<r2)mesh.setMatrixAt(mesh.count++,m);
      }
    }
  };
}

export async function installCraft({scene,glb,data,camera}){
  const [rows,bytes,sedges]=await Promise.all([read('garden.json','json'),read('canopy.bin','arrayBuffer'),read('sedges.json','json')]);
  const stats=prune(glb,rows),grain=grainTexture(),clock={value:0};
  const asphalt=paving('asphalt',grain),slab=paving('slab',grain);
  stats.roads=0;
  glb.traverse(o=>{
    if(!o.isMesh)return;
    const name=o.userData.name||o.name;
    if(o.material.name==='岸草 · 结缕草'&&name.includes('湖盆'))lawn(o,grain);
    if(!/^(白堤|苏堤).*?(路芯|滨水步道)/.test(name))return;
    o.material=name.includes('路芯')?asphalt:slab;o.receiveShadow=true;stats.roads++;
  });
  const detail=new T.Group();detail.name='双堤 · 近景';scene.add(detail);
  function make(geo,mat,n,casts){
    const o=new T.InstancedMesh(geo,mat,n);
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.count=0;
    o.frustumCulled=false;o.castShadow=casts;o.receiveShadow=true;
    detail.add(o);return o;
  }
  const branch=treeMaterial(clock,grain,false),frond=treeMaterial(clock,grain,true);
  const meshes=new Map(),random=generator(14507);
  const {g,m}=woodland(),distant=make(g,m,stats.bushes,false);
  const trees=rows.map(([x,y,z,id,s,a,height=s,small])=>({
    far:small?pose(x,y-2.38*height,z,a,s*11.1,height*11.52,s*11.1):null,
    p:new V(x,y,z),id,m:pose(x,y,z,a,s,height,s),color:new T.Color(random(.84,1.15),random(.82,1.08),random(.92,1.20))
  }));
  for(const [key,geo] of bank(bytes)){
    const level=key%5,cap=trees.filter(t=>t.id===Math.floor(key/5)).length;
    meshes.set(key,make(geo,level===4?frond:branch,cap,level<2));
  }
  const roadUpdate=verge(data,grain,make,rows,sedges);
  const previous=new V(Infinity,0,0);
  function update(seconds){
    clock.value=seconds;
    const p=camera.position;
    if(previous.distanceToSquared(p)<1.44)return;
    previous.copy(p);
    for(const o of detail.children)o.count=0;
    for(const tree of trees)tree.d=tree.p.distanceToSquared(p);
    trees.sort((a,b)=>a.d-b.d);
    stats.trees=[0,0,0,0];
    for(const {d,id,m,color,far} of trees){
      if(d>3600**2)break;
      if(far&&d>55**2){
        distant.setMatrixAt(distant.count,far);distant.setColorAt(distant.count++,color);
        continue;
      }
      const l=(d<26**2&&stats.trees[0]<11)?0:(d<68**2&&stats.trees[1]<41)?1:(d<186**2&&stats.trees[2]<130)?2:3;
      const mesh=meshes.get(id*5+l);
      mesh.setColorAt(mesh.count,color);mesh.setMatrixAt(mesh.count++,m);stats.trees[l]++;
      if(willow(id)&&d<79**2){
        const hanging=meshes.get(id*5+4);
        hanging.setMatrixAt(hanging.count++,m);
      }
    }
    roadUpdate(p);
    stats.distant=distant.count;stats.triangles=0;stats.draws=0;
    for(const o of detail.children){
      o.visible=o.count>0;
      if(!o.visible)continue;
      o.instanceMatrix.needsUpdate=true;
      if(o.instanceColor)o.instanceColor.needsUpdate=true;
      stats.draws++;stats.triangles+=o.count*(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
    }
  }
  update(0);return {stats,update};
}

// Only the path-side portion of the shared ground benefits from centimetre grain.
// Leave the hills, aerial land-cover and shore depth shaders intact.
function lawn(mesh,grain){
  const m=mesh.material,hook=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>key+'-path-side';
  mesh.receiveShadow=true;
  m.onBeforeCompile=function(s,r){
    hook.call(this,s,r);
    s.uniforms.vergeNoise={value:grain};
    s.vertexShader='varying vec3 vergePt;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vergePt=(modelMatrix*vec4(transformed,1.)).xyz;
    `);
    s.fragmentShader=`
      varying vec3 vergePt;uniform sampler2D vergeNoise;
      float toPath(vec2 p,vec2 a,vec2 b){
        vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 groundXZ=vergePt.xz;
      float edgeDistance=min(toPath(groundXZ,vec2(-879.,-993.),vec2(-127.,1335.)),
                             toPath(groundXZ,vec2(130.,-1068.),vec2(640.,-1714.)));
      edgeDistance=min(edgeDistance,toPath(groundXZ,vec2(-49.,524.),vec2(-7.,535.)));
      float grassMask=(1.-smoothstep(30.,54.,edgeDistance))*(1.-smoothstep(.55,.96,vergePt.y));
      vec3 grainA=texture2D(vergeNoise,groundXZ*.0032).rgb-.5;
      vec3 grainB=texture2D(vergeNoise,groundXZ*.034).rgb-.5;
      vec3 grainC=texture2D(vergeNoise,groundXZ*.24).rgb-.5;
      float hue=smoothstep(-.37,.37,grainA.r+.39*grainB.g+.16*grainC.z);
      vec3 soil=mix(vec3(.36,.49,.24),vec3(.73,.59,.32),hue);
      float value=1.+.35*grainA.y+.34*grainB.x+.47*grainB.y+.78*grainC.z+.73*grainC.r;
      diffuseColor.rgb*=mix(vec3(1.),soil*max(.12,value),grassMask);
    `);
  };
  m.needsUpdate=true;
}
