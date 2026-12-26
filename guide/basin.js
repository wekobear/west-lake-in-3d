// Overview-only illumination. The field encodes concavity, slope occlusion and
// unsigned distance to the same water boundary that cuts the triangulated basin.
import {TextureLoader, MeshBasicMaterial, DataTexture, RedFormat, RepeatWrapping, LinearFilter, LinearMipMapLinearFilter} from 'three';

import {season} from './sky.js';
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
  diffuseColor.rgb=stone+vec3(.19,.135,.094)*hourTint.z*max(0.,-side);
`;
const water=`
  float edge=attr.b;
  vec3 eye=normalize(cameraPosition-basinCoord);
  float reflected=pow(1.-max(0.,eye.y),2.);
  float coast=.54*edge+.46*pow(edge,6.);
  vec3 pool=mix(vec3(.015,.083,.092),vec3(.097,.207,.196),.48+.28*p1+.10*p2-.19*pos.y/2000.);
  pool=mix(pool,vec3(.096,.199,.145),.87*edge);
  vec2 ripple=vec2(pos.x+.33*pos.y,pos.y);
  float rip=texture2D(fineTone,ripple*vec2(.00048,.0031)).r-.5;
  float flash=pow(max(0.,dot(reflect(-eye,vec3(0.,1.,0.)),normalize(vec3(.54,.73,-.49)))),12.);
  pool=mix(pool,vec3(.53,.63,.66),reflected*.52+.11*flash);
  pool+=vec3(.092,.085,.072)*(p3*.18+(.10+.6*flash)*rip);
  pool=mix(pool,vec3(.024,.084,.075),coast*.69);
  float glint=smoothstep(-.40,.54,p2+.31*p3+.16*rip);
  vec3 sky=mat3(vec3(.52,.67,.64),vec3(.19,.56,.62),vec3(.91,.458,.231))*hourTint;
  pool=mix(pool,sky,(.1+.17*glint+.21*reflected)*(1.-coast*.84));
  diffuseColor.rgb=pool;
`;
function relief(tex,noise,liquid){
 const mat=new MeshBasicMaterial();
 mat.customProgramCacheKey=()=>liquid?'westlake-surface':'westlake-relief';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.hourTint=season;shader.uniforms.basinField={value:tex};shader.uniforms.fineTone={value:noise};
  const vary='varying vec3 basinCoord;varying vec3 basinNormal;\n';
  shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   basinCoord=(modelMatrix*vec4(transformed,1.)).xyz;
   basinNormal=normalize(mat3(modelMatrix)*normal);
  `);
  shader.fragmentShader=vary+'uniform vec3 hourTint;uniform sampler2D basinField;uniform sampler2D fineTone;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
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
 const state={ready:false,active:false},items=[],noise=grain();
 let tex,earth,lake,disposed=false;
 state.paint=enabled=>{
  if(!state.ready||enabled===state.active)return;
  for(const [o,original,temp] of items)o.material=enabled?temp:original;
  state.active=enabled;
 };
 state.dispose=()=>{disposed=true;state.paint(false);noise.dispose();tex?.dispose();earth?.dispose();lake?.dispose()};
 new TextureLoader().load(new URL('./detail/basin.png',import.meta.url).href,t=>{
  if(disposed||view.disposed){t.dispose();return}
  tex=t;tex.anisotropy=2;
  earth=relief(t,noise,false);lake=relief(t,noise,true);
  view.glb.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh)return;
   const label=o.material.name,wet=label.startsWith('湖水  |  近涟');
   if(!wet&&!label.startsWith('林带 ')&&!(label==='岸草 · 结缕草'&&o.geometry.attributes.position.count>=15000))return;
   items.push([o,o.material,wet?lake:earth]);
  });
  state.count=items.length;
  state.ready=items.length===7;
  view.dirty=true;
 },undefined,()=>{ /* The original terrain palette still works offline. */ });
 return state;
}
