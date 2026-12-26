import {atmosphere,season,sunlight,weather} from './sky.js';
import {TextureLoader,SRGBColorSpace} from 'three';

// Scalar visibility, not surface colour. Rasterised from lake.glb and the
// transformed crowns, including the low morning sun passing through leaf gaps.
const shadeMap={value:null},shadeReady={value:false};
// Orthographic diffuse irradiance on the causeway DSM in the morning light.
// The mesh, projection and fog remain fully three-dimensional as the eye moves.
const verge={value:null},vergeReady={value:false};
function dawnGround(s,plaster,lawn){
 // Shader-local defines must not change the next pass's program cache key.
 s.defines={...s.defines};
 if(lawn){
  if(!verge.value){
   const t=new TextureLoader().load(new URL('./verge.png',import.meta.url).href,()=>{
    vergeReady.value=true;
    if(window.__guide?.view)window.__guide.view.dirty=true;
   },undefined,()=>{});
   t.flipY=false;t.anisotropy=8;t.colorSpace=SRGBColorSpace;verge.value=t;
  }
  s.defines.BAIDI_VERGE=1;
  Object.assign(s.uniforms,{verge,vergeReady});
  s.fragmentShader='uniform sampler2D verge;uniform bool vergeReady;\n'+s.fragmentShader;
 }
 if(plaster)s.defines.NORTH_PLASTER=1;
 if(!shadeMap.value){
  const t=new TextureLoader().load(new URL('./shade.png',import.meta.url).href,()=>{
   shadeReady.value=true;
   const v=window.__guide?.view;
   if(v)v.dirty=true;
  },undefined,()=>{ /* Original material remains available without light data. */ });
  t.flipY=false;t.anisotropy=8;shadeMap.value=t;
 }
 s.uniforms.shadeMap=shadeMap;s.uniforms.shadeReady=shadeReady;
 s.fragmentShader='uniform sampler2D shadeMap;uniform bool shadeReady;\n'+s.fragmentShader
 .replace('#include <opaque_fragment>',`
  if(dawnEnabled && shadeReady){
   vec3 site=cameraPosition+sightLine;
   vec2 metres=site.xz-vec2(-400.,-2420.);
   vec2 edge=min(metres,vec2(1600.,1024.)-metres);
   float blend=smoothstep(0.,115.,min(edge.x,edge.y));
   vec3 field=texture2D(shadeMap,metres/vec2(1600.,1024.)).rgb;
   blend*=field.b*(.32+.68*airMix.x); // Broad bank coverage excludes the narrow two-sided causeway.
   #ifdef NORTH_PLASTER
    // The sun-space depth is measured in metres above lake level. Test
    // against the actual facade height, not the shadow at its footprint.
    vec2 solar=metres-site.y*vec2(.9667379,-.2342902)/.1025959;
    float crown=texture2D(shadeMap,solar/vec2(1600.,1024.)).g*64.;
    float blocked=smoothstep(.25,2.,crown-site.y);
    vec3 response=mix(vec3(1.),vec3(.07,.13,.21),blocked);
   #else
   // The overview grass palette is highly reflective. Dark forest floor
   // receives cooler diffuse light from the sky through the gaps.
   float openSky=1.-field.r;
   vec3 response=mix(vec3(.028,.05,.082),vec3(.47,.59,.66),openSky*openSky);
   #endif
   outgoingLight*=mix(vec3(1.),response,blend);
   #ifdef BAIDI_VERGE
    if(vergeReady){
     vec2 uv=(site.xz-vec2(496.,-1590.))/64.;
     vec2 border=min(uv,1.-uv);
     float edgeFade=smoothstep(0.,.14,min(border.x,border.y));
     vec3 grass=texture2D(verge,uv).rgb;
     float visible=edgeFade*(1.-smoothstep(.08,.15,abs(site.y-.51)))*(1.-smoothstep(.09,.22,grass.b));
     outgoingLight=mix(outgoingLight,grass*1.22,(.36+.52*airMix.x)*visible);
    }
   #endif
  }
  #include <opaque_fragment>
 `);
}
// Apply the master's sightline attenuation on opaque and cut-out north-bank
// surfaces. Both eye and mirrored passes use their own path lengths, in metres.
// No screen texture, depth pass or additional drawing is involved.
const layers=new WeakMap(),overviewLayers=new WeakMap();
export function dawnAir(root,enabled,overview=false){
 if(!root)return;
 // The static GLB retains the same material bindings across every chapter.
 // Toggle its uniforms without walking thousands of hidden instances.
 const bound=overviewLayers.get(root);
 if(bound){for(const uniform of bound)uniform.value=enabled;return}
 const visited=new Set();
 root.traverse(item=>{
  if(!item.isMesh)return;
  for(const m of Array.isArray(item.material)?item.material:[item.material]){
   if(!m||m.userData.hull||visited.has(m)||!m.fog||m.isShaderMaterial||m.transparent&&m.opacity<.7)continue;
   visited.add(m);
   const old=layers.get(m);
   if(old){old.value=enabled;continue}
   if(!enabled&&!overview)continue;
   const active={value:enabled};layers.set(m,active);
   const bind=m.onBeforeCompile,key=m.customProgramCacheKey();
   const plaster=item.userData.original===3&&m.name==='灰泥';
   // Restrict this field to the shoreline mesh and the original DSM.
   const ground=item.userData.original===1&&m.name==='水岸 · 苔石'||
    item.name.includes('湖盆')&&(/^林带 /.test(m.name)||m.name==='岸草 · 结缕草');
   const lawn=ground&&m.name==='岸草 · 结缕草';
   const dusk=(item.userData.original===0||item.name.includes('湖盆'))&&/^(林带 |山林 · 青黛|岸草 · 结缕草)/.test(m.name);
   m.customProgramCacheKey=()=>key+(dusk?'-dusk-floor-1':'')+(overview?'-overview':'')+(lawn?'-baidi-verge-v1':plaster?'-lake-plaster-v1':ground?'-lake-ground-v1':'-lake-air-v1');
   m.onBeforeCompile=function(s,r){
    bind.call(this,s,r);
    if(!s.vertexShader.includes('#include <fog_vertex>')||
       !s.fragmentShader.includes('#include <fog_fragment>')||
       !s.fragmentShader.includes('#include <tonemapping_fragment>'))return;
    Object.assign(s.uniforms,{dawnEnabled:active,airMix:season,airSun:sunlight,skyWeather:weather});
    // The old shoreline trees share the CHMv2 atmosphere in both overview
    // passes. Detail mode keeps the original close-range lighting below.
    if(overview){
     Object.assign(s.uniforms,{weather,season,sunlight});
     s.fragmentShader=atmosphere+'\n'+s.fragmentShader;
    }
    if(ground||plaster)dawnGround(s,plaster,lawn);
    if(dusk)bindDusk(s);

    s.vertexShader='varying vec3 sightLine;\n'+s.vertexShader.replace('#include <fog_vertex>',`
     #include <fog_vertex>
     sightLine=mvPosition.xyz*mat3(viewMatrix);
    `);
    s.fragmentShader='varying vec3 sightLine;uniform bool dawnEnabled;uniform vec3 airMix,airSun,skyWeather;\n'+s.fragmentShader
    .replace('#include <fog_fragment>',overview?'':`
     if(!dawnEnabled){
      #include <fog_fragment>
     }
    `).replace('#include <tonemapping_fragment>',`
     #ifdef USE_FOG
     ${overview?'if(!dawnEnabled)gl_FragColor.rgb=aerial(gl_FragColor.rgb,cameraPosition+sightLine);':''}
     if(dawnEnabled){
      float h=clamp((cameraPosition.y+sightLine.y-1.)/257.,0.,1.);
      float coeff=dot(airMix,vec3(.00049,.00038,.00051))*mix(1.,.59,smoothstep(.0,.93,h));
      float path=length(sightLine);
      // Avoid an additive veil on nearby woodwork; its light probes already
      // include the contribution from outside the room.
      path*=smoothstep(9.,38.,path);
      float facing=max(0.,dot(sightLine/max(.001,length(sightLine)),airSun));
      vec3 sky=mat3(vec3(.491,.567,.603),vec3(.485,.685,.84),vec3(.83,.436,.259))*airMix;
      sky+=pow(facing,8.)*vec3(.215,.117,.036);
      // Mist thickens just above water. Keep a trace of the higher ridges.
      float veil=coeff*path+.18*(airMix.x+.42*airMix.z)*exp(-9.*h)*smoothstep(60.,520.,path);
      // Model-space architectural lighting stays registered in the reflected pass.
      if(skyWeather.y>.001){
       vec3 site=cameraPosition+sightLine;
       float radius=distance(site.xz,vec2(482.67,1232.05));
       float tower=(1.-smoothstep(19.,26.,radius))*smoothstep(25.,35.,site.y);
       float eaves=pow(.5+.5*cos((site.y-38.)*.7854),7.);
       float arch=1.-smoothstep(26.,58.,distance(site.xz,vec2(676.67,-1762.72)));
       float hall=1.-smoothstep(18.,34.,distance(site.xz,vec2(-19.,-876.)));
       vec3 face=normalize(cross(dFdx(sightLine),dFdy(sightLine)));
       float wash=.33+.67*max(0.,dot(face,normalize(vec3(.52,-.26,.83))));
       float grain=clamp(dot(diffuseColor.rgb,vec3(.9,1.7,.55)),.10,1.);
       float lights=tower*(.056+.55*eaves)+arch*.15+hall*.12;
       gl_FragColor.rgb+=vec3(1.,.48,.162)*lights*skyWeather.y*wash*(.3+grain);
      }
      sky=mix(mix(sky,vec3(.36,.484,.52),skyWeather.x),vec3(.015,.033,.074),skyWeather.y);
      veil*=1.+.78*skyWeather.x-.25*skyWeather.y;
      gl_FragColor.rgb=mix(sky,gl_FragColor.rgb,exp(-veil));
     }
     #endif
     #include <tonemapping_fragment>
    `);
   };
   m.needsUpdate=true;
  }
 });
 if(overview)overviewLayers.set(root,Array.from(visited,m=>layers.get(m)));
}

// Dusk transmittance, rasterized at 0.5 m from the south bank DSM, tree
// placement matrices and level-zero crown meshes. No camera-space mask.
const duskTex={value:null},duskReady={value:false};
const duskEnabled={value:false};
export function duskGround(active){
 duskEnabled.value=active;
 if(active)loadDusk();
}
export function loadDusk(){
 if(!duskTex.value){
  const t=new TextureLoader().load(new URL('./dusk-ground.png',import.meta.url).href,()=>{
   duskReady.value=true;
   if(window.__guide?.view)window.__guide.view.dirty=true;
  },undefined,()=>{ /* Keep the unshaded terrain when the optional asset is unavailable. */ });
  t.flipY=false;t.anisotropy=8;duskTex.value=t
 }
 return duskTex.value
}
function bindDusk(s){
    Object.assign(s.uniforms,{duskTex,duskReady,duskEnabled});
    s.vertexShader='varying vec2 duskXZ;\n'+s.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     duskXZ=(modelMatrix*vec4(transformed,1.)).xz;
    `);
    s.fragmentShader='uniform sampler2D duskTex; uniform bool duskReady,duskEnabled; varying vec2 duskXZ;\n'+s.fragmentShader
    .replace('#include <opaque_fragment>',`
     if(duskEnabled&&duskReady){
      vec2 pos=duskXZ-vec2(-192.,544.), span=vec2(1152.,928.);
      vec2 dist=min(pos,span-pos);
      float edge=smoothstep(0.,54.,min(dist.x,dist.y));
      float sun=texture2D(duskTex,pos/span).r*(255./252.);
      vec3 light=mix(vec3(.245,.269,.296),vec3(1.15,1.015,.89),sun);
      outgoingLight*=mix(vec3(1.),light,edge);
     }
     #include <opaque_fragment>
    `);
}
