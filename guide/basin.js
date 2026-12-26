// Overview-only illumination. The field encodes concavity, slope occlusion and
// unsigned distance to the same water boundary that cuts the triangulated basin.
import {TextureLoader, MeshBasicMaterial, DataTexture, RedFormat, RepeatWrapping, LinearFilter, LinearMipMapLinearFilter} from 'three';

import {atmosphere,season,sunlight,weather} from './sky.js';
import {dawnAir} from './air.js';
import {rainGLSL,reflectScene} from './water.js';
import {WebGLRenderTarget,PerspectiveCamera,Matrix4} from 'three';
function grain(){
 const sample = new Uint8Array(128*128);
 let state=181;
 for(let i=0;i<sample.length;i++){state=(Math.imul(1664525,state)+1013904223)>>>0;sample[i]=state>>>24;}
 const t=new DataTexture(sample,128,128,RedFormat);
 t.wrapS=t.wrapT=RepeatWrapping;
 t.magFilter=LinearFilter;t.minFilter=LinearMipMapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}
const land=`
  float z=max(0.,basinCoord.y);
  float edge=attr.b;
  float shade=attr.g;
  float bend=2.*attr.r-1.;
  float canopy=smoothstep(1.,43.,z+21.*p1+12.*p2);
  vec3 lawn=vec3(.338,.333,.212);
  vec3 wood=vec3(.048,.131,.098);
  vec3 woods=mix(lawn,wood,.15+.83*canopy);
  woods=mix(woods,vec3(.106,.165,.093),edge*.89);
  vec3 N=normalize(basinNormal);
  float side=dot(N,vec3(.899,.44,.347))-.44;
  float slope=clamp(1.+side*.98,.48,1.5);
  float shape=slope*(.51+.49*shade)*(1.+.40*bend);
  float leaf=1.+p1*.16+p2*.16+p3*.17+p4*.13;
  vec3 stone=woods*shape*leaf;
  stone+=max(0.,side)*vec3(.069,.042,.002);
  stone=mix(stone,vec3(.049,.114,.101),.24*smoothstep(130.,350.,z));
  stone=mix(stone,vec3(.051,.092,.068),.44*pow(edge,5.));
  vec3 ridge=vec3(.117,.249,.236);
  stone=mix(stone,ridge,.26*smoothstep(22.,180.,z));
  stone+=vec3(.013,.038,.023)*shade;
  stone*=mat3(vec3(.934,1.03,1.06),vec3(.83,1.025,.97),vec3(1.39,.85,.54))*hourTint;
  vec3 field=texture2D(region,(pos+vec2(8000.,9600.))/19200.).rgb;
  float urban=smoothstep(.385,.61,field.g);
  vec3 block=mix(vec3(.163,.211,.148),vec3(.35,.342,.31),urban);
  stone=mix(stone*.84,block,.89*urban);
  stone=mix(stone,vec3(.038,.148,.168),smoothstep(.795,.96,field.g)*(1.-edge));
  stone+=vec3(.12,.082,.047)*hourTint.z*max(0.,-side);
  // Trace the coarse height/occlusion field towards the sun.
  float occ=0.;
  for(int i=1;i<6;i++){
    vec2 offset=sunlight.xz*float(i)*9.;
    float height=texture2D(region,(pos+offset+vec2(8000.,9600.))/19200.).b;
    occ=max(occ,height-float(i)*sunlight.y*.138);
  }
  stone*=(1.-.63*field.b)*(1.-.56*max(occ,0.));
  diffuseColor.rgb=aerial(climate(stone)+weather.y*urban*vec3(.043,.018,.003),basinCoord);
`;
const water=`
  float edge=attr.b;
  vec3 eye=normalize(cameraPosition-basinCoord);
  vec2 wind=mat2(.83,.56,-.56,.83)*pos;
  float t=weather.z;
  vec2 waves=vec2(
   texture2D(fineTone,wind*vec2(.00047,.0039)+t*vec2(.0011,.003)).r,
   texture2D(fineTone,pos*vec2(.0038,.001)+t*vec2(-.004,.0021)).r)-.5;
  waves+=.43*(texture2D(fineTone,wind*.012+vec2(t*.015,0.)).rr-.5);
  waves+=rainSlope(pos)*.8;
  vec3 norm=normalize(vec3(waves.x*.085,1.,waves.y*.122));
  vec3 ray=reflect(-eye,norm);
  float fresnel=.036+.964*pow(1.-max(0.,dot(eye,norm)),4.);
  vec4 clip=reflection*vec4(basinCoord,1.);
  vec2 tc=clip.xy/max(.001,clip.w)*.5+.5;
  vec3 mirrored=texture2D(mirror,clamp(tc+waves*.017,.002,.998)).rgb;
  vec3 sky=mix(mistColor(ray),climate(vec3(.061,.275,.466)),smoothstep(0.,.8,ray.y));
  vec3 body=mix(vec3(.006,.074,.094),vec3(.023,.169,.168),.38+.38*p1+.19*p2);
  body=mix(body,vec3(.112,.283,.198),edge*.63);
  body*=1.-.65*pow(edge,4.);
  vec3 pool=mix(climate(body),sky,.089+waves.x*.055);
  float shine=pow(max(0.,dot(ray,sunlight)),155.);
  float shaft=pow(max(0.,dot(normalize(ray.xz),normalize(sunlight.xz))),42.);
  vec3 glint=vec3(1.,.74,.41)*(shine*1.27+.062*shaft)*(.62+waves.y)*(1.-weather.x)*(1.-.88*weather.y);
  pool=mix(pool,mirrored,.055+.88*fresnel)+glint;
  // Low, elongated light paths along the lit eastern waterfront.
  float street=texture2D(fineTone,vec2(pos.y*.00038+waves.x*.001,pos.x*.000034)).r;
  float quay=smoothstep(610.,1610.,pos.x)*(.28+.72*edge);
  pool+=weather.y*quay*vec3(1.86,.738,.148)*pow(street,3.)*(.42+waves.y);
  diffuseColor.rgb=aerial(pool,basinCoord);
`;
function relief(tex,noise,liquid,pass){
 const mat=new MeshBasicMaterial({fog:false});
 mat.customProgramCacheKey=()=>liquid?'westlake-surface':'westlake-relief';
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{weather,season,sunlight,region:pass.v.region.region,mirror:{value:pass.rt.texture},reflection:{value:pass.projection}});
  shader.uniforms.hourTint=season;shader.uniforms.basinField={value:tex};shader.uniforms.fineTone={value:noise};
  const vary='varying vec3 basinCoord;varying vec3 basinNormal;\n';
  shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   basinCoord=(modelMatrix*vec4(transformed,1.)).xyz;
   basinNormal=normalize(mat3(modelMatrix)*normal);
  `);
  shader.fragmentShader=vary+atmosphere+(liquid?rainGLSL.replace('uniform vec3 weather;',''):'')+'uniform mat4 reflection;uniform sampler2D region,mirror;uniform vec3 hourTint;uniform sampler2D basinField;uniform sampler2D fineTone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   vec2 pos=basinCoord.xz;
   vec2 uvField=.5+pos*vec2(1.,-1.)/7680.;
   vec3 attr=texture2D(basinField,uvField).rgb;
   float inland=smoothstep(.0,.09,min(min(uvField.x,uvField.y),min(1.-uvField.x,1.-uvField.y)));
   attr=mix(vec3(.5,1.,0.),attr,inland);
   float p1=texture2D(fineTone,pos*.000031).r-.5;
   float p2=texture2D(fineTone,mat2(.77,-.63,.63,.77)*pos*.00013).r-.5;
   float p3=texture2D(fineTone,pos*.00049).r-.5;
   float p4=texture2D(fineTone,pos*.00117).r-.5;
   ${liquid?water:land}
  `);
 };
 return mat;
}
export function basinLayer(view){
 dawnAir(view.glb,false,true);
 const state={ready:false,active:false},items=[],noise=grain();
 let tex,earth,lake,disposed=false;
 const pass={v:view,rt:new WebGLRenderTarget(640,384),projection:new Matrix4(),eye:new PerspectiveCamera(),count:0};
 state.reflect=(now,high)=>{
  if(!state.active)return;
  const delay=high?34:70;
  if(now-pass.last<delay&&view.tween)return;
  if(pass.last && pass.lastEye.equals(view.camera.matrixWorld)&&pass.hour===view.daylight.id&&!view.daylight.duration&&
     pass.fov===view.camera.fov&&pass.aspect===view.camera.aspect&&pass.high===high&&!pass.transition)return;
  pass.rt.setSize(high?928:544,high?544:336);
  reflectScene(pass);
  pass.last=now;pass.lastEye=view.camera.matrixWorld.clone();pass.hour=view.daylight.id;
  pass.transition=!!view.daylight.duration;pass.fov=view.camera.fov;pass.aspect=view.camera.aspect;pass.high=high;
 };
 state.paint=enabled=>{
  if(!state.ready||enabled===state.active)return;
  for(const [o,original,temp] of items){
   if(o!==state.surface||!view.song)o.material=enabled?temp:original;
  }
  state.active=enabled;
 };
 state.dispose=()=>{pass.rt.dispose();disposed=true;state.paint(false);noise.dispose();tex?.dispose();earth?.dispose();lake?.dispose()};
 state.loaded=new TextureLoader().loadAsync(new URL('./detail/basin.png',import.meta.url).href).then(t=>{
  if(disposed||view.disposed){t.dispose();return}
  tex=t;tex.anisotropy=2;
  earth=relief(t,noise,false,pass);lake=relief(t,noise,true,pass);
  view.glb.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh)return;
   const label=o.material.name,wet=label.startsWith('湖水  |  近涟');
   if(!wet&&!label.startsWith('林带 ')&&!(label==='岸草 · 结缕草'&&o.geometry.attributes.position.count>=15000))return;
   if(wet)state.surface=pass.surface=o;
   items.push([o,o.material,wet?lake:earth]);
  });
  state.texture=t;state.count=items.length;
  state.ready=items.length===7;
  view.dirty=true;
 });
 return state;
}
