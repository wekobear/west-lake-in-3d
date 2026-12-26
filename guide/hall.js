import * as T from 'three';
import {season} from './sky.js';
// Local X along the facade, Y towards the moon gate and Z up.
// Probes clipped by the actual R47 wall, sash, ceiling and display geometry.
let volume;
// Loaded only alongside the G-view probes. A missing optional bake leaves
// the original wood and pane shaders usable, even with no texture bound.
function loadBay(){
 return new Promise(resolve=>{
  const image=new Image();
  image.onload=()=>resolve(image);
  image.onerror=()=>resolve(null);
  image.src='./detail/hall-bay.png'
 })
}
export function hallData(){
 if(!volume)volume=Promise.all([loadBay(),fetch('./detail/hall-light.bin').then(async r=>{
  if(!r.ok)throw Error('hall probes');
  const bytes=new Uint8Array(await r.arrayBuffer());
  if(bytes.length!==56*68*36*4)throw Error('hall probe size');
  return bytes
 })]).then(([bay,grid])=>({bay,grid})).catch(()=>{volume=null;return null});
 return volume
}
const start=`
varying vec3 hallPosition;
uniform highp sampler3D hallGrid;
uniform vec3 roomTime;
vec3 hallLocal(vec3 offset){
 return vec3(dot(offset.xz,vec2(.75470958,-.65605903)),dot(offset.xz,vec2(-.65605903,-.75470958)),offset.y);
}
`;
// The second sample is farther into the room, below the lintels. The local
// visibility still comes from the nearest probe on the receiving surface.
const timber=`
 vec3 pickup=room+Nroom*.28;
 pickup.xy=clamp(pickup.xy,vec2(-2.54,10.27),vec2(2.54,16.05));
 pickup.z=clamp(pickup.z,1.37,3.89);
 vec4 openSpace=texture(hallGrid,(pickup-vec3(-3.5,9.,.75))/vec3(7.,8.5,4.5));
 vec2 skyFlux=mix(L.rg,openSpace.rg,.57);
 float underside=max(0.,-Nroom.z);
 // Short-range ambient visibility is measured separately from the longer
 // paths (alpha) reaching the white walls. Let those paths fill deep shade.
 float returnLight=dot(skyFlux,vec2(.69,.62))*(.78+.57*underside);
 float wallReturn=openSpace.a*(1.-smoothstep(.07,.29,skyFlux.r+skyFlux.g));
 returnLight+=.32*wallReturn*(.76+.24*underside);
 lit+=diffuseColor.rgb*vec3(1.,.98,.94)*returnLight*(.42+.58*access);
 // Broad sky response on the existing wood finish. The source directions
 // are measured from the lake opening and the moon gate in the local frame.
 vec3 viewRoom=hallLocal(normalize(cameraPosition-hallPosition));
 vec3 reflected=reflect(-viewRoom,Nroom);
 vec3 lake=normalize(vec3(0.,9.46,2.64)-room);
 vec3 gate=normalize(vec3(0.,16.78,2.25)-room);
 vec2 lobe=max(vec2(dot(reflected,lake),dot(reflected,gate)),vec2(0.));
 vec2 incidence=max(vec2(dot(Nroom,lake),dot(Nroom,gate)),vec2(0.));
 lobe=lobe*lobe;
 float grazing=1.-clamp(dot(Nroom,viewRoom),0.,1.);
 float sheen=(.036+.12*grazing*grazing*grazing)*(.23+.77*access);
 lit+=1.36*sheen*dot(skyFlux,lobe*lobe*incidence)*front;
 lit*=1.-.31*exp(-max(room.z-1.044,0.)*20.);
 // Contact against the actual beam edges, too thin for the 125 mm probes.
 // Longitudinal members are 204 mm wide and transverse members 202 mm.
 float crossRun=min(abs(room.y-13.25),min(abs(room.y-10.18),abs(room.y-16.57)));
 float alongRun=abs(abs(room.x)-1.86);
 float depth=max(0.,min(crossRun-.101,alongRun-.102));
 float ceiling=underside*smoothstep(4.63,4.649,room.z);
 lit*=1.-.44*exp(-depth*11.)*ceiling;
 // Backscattered lake and wall light on the beams below the ceiling.
 float beam=smoothstep(4.20,4.32,room.z)*(1.-smoothstep(4.62,4.65,room.z));
 lit+=beam*diffuseColor.rgb*(.42*skyFlux.r+.18*openSpace.a)*(.6+.4*access)*vec3(.93,.97,1.);
 // The inside stone shoes meet the timbers at 1.164 m.
 float radial=length(vec2(abs(room.x)-1.86,room.y-9.72));
 float shaft=1.-smoothstep(.148,.16,radial);
 lit*=1.-shaft*.54*exp(-abs(room.z-1.164)*34.);
`;
// Existing finish receives a different response from the broad, low openings
// and from the ceiling. Grain is sampled from the wood already on the mesh.
const finish=`
 float fibre=smoothstep(.027,.067,diffuseColor.r);
 float polish=.34+.66*fibre;
 float towardLake=max(0.,-reflected.y);
 float towardGate=max(0.,reflected.y);
 float distLake=max(0.,room.y-9.46)/max(.03,towardLake);
 float distGate=max(0.,16.78-room.y)/max(.03,towardGate);
 vec3 waterSide=room+reflected*distLake;
 vec3 gardenSide=room+reflected*distGate;
 float roughSpread=.10+.23*(1.-polish);
 float glassPath=1.-smoothstep(.0,.5+distLake*roughSpread,
    max(abs(waterSide.x)-1.52,abs(waterSide.z-2.65)-1.19));
 float courtyard=1.-smoothstep(1.17,1.44+distGate*roughSpread,
    length(gardenSide.xz-vec2(0.,2.25)));
 float fromSky=glassPath*towardLake*skyFlux.x+.53*courtyard*towardGate*skyFlux.y;
 float fd=.018+.41*pow(grazing,4.);
 float varnish=fd*fromSky*polish*(.35+.65*access);
 lit=mix(lit,vec3(dot(lit,vec3(.213,.715,.072))),.52);
 lit+=vec3(.58,.79,1.)*varnish;
`;
const plaster=`
 // The side walls meet the fascia at 4.32 m and the timber skirt at 1.49 m.
 float side=abs(Nroom.x);
 float reveal=max(0.,min(4.32-room.z,room.z-1.49));
 float corner=max(0.,min(16.34-room.y,room.y-10.08));
 float surround=side*max(exp(-reveal*7.),exp(-corner*5.));
 lit*=1.-.29*surround;
 // Keep directional sunlight on the plaster, with the real shadow map.
 lit+=reflectedLight.directDiffuse*(.32*side*(.76+.24*access));
`;
const indirect=(wood,wall,inside)=>`
 vec3 room=hallLocal(hallPosition-vec3(-14.1,0.,-866.));
 vec3 Nroom=hallLocal(inverseTransformDirection(normal,viewMatrix));
 vec3 probe=(room+Nroom*.091-vec3(-3.5,9.,.75))/vec3(7.,8.5,4.5);
 vec4 L=texture(hallGrid,probe);
 vec3 edges=min(probe,1.-probe);
 float inRoom=smoothstep(.0,.053,min(min(edges.x,edges.y),edges.z));
 vec3 blue=vec3(.58,.79,1.08);
 // Window and courtyard probes share visibility but receive different light.
 vec3 front=mat3(vec3(1.23,1.04,.865),vec3(1.,1.14,1.27),vec3(1.52,.82,.412))*roomTime;
 blue*=vec3(1.,1.,1.)-vec3(.04,.22,.33)*roomTime.z;
 vec3 bounce=(vec3(.046,.047,.052)+.089*L.a)+
     (.675-.46*Nroom.y)*L.r*front+(.83+.49*Nroom.y)*L.g*blue;
 float access=smoothstep(.21,.89,L.b);
 // The material receives more cool skylight close to the threshold.
 vec3 lit=outgoingLight*.50+diffuseColor.rgb*bounce;
 lit*=.35+.65*access;
 ${wood?timber+(inside?finish:''):wall?plaster:''}
 outgoingLight=mix(outgoingLight,lit,inRoom);
`;
const contact=`
 // Distances to the four real feet of each table (394 and 411), and the
 // column bases (408). The 62/86 mm feet are narrower than a probe cell.
 vec2 caseFoot=abs(abs(room.xy-vec2(-1.75,12.68))-vec2(.73,.245))-.043;
 vec2 standFoot=abs(abs(room.xy-vec2(2.44,11.81))-vec2(.155,.83))-.031;
 float feet=min(length(max(caseFoot,vec2(0.))),length(max(standFoot,vec2(0.))));
 float bases=max(0.,length(vec2(abs(room.x)-1.86,room.y-9.72))-.212);
 float skirt=max(0.,2.797-abs(room.x));
 float occlusion=.61*exp(-feet*48.)+.20*exp(-feet*7.8);
 occlusion=max(occlusion,.52*exp(-bases*19.)+.16*exp(-bases*4.));
 outgoingLight*=1.-max(occlusion,.48*exp(-skirt*14.))*max(.0,Nroom.z);
`;
const floor=`
 vec4 tileClip=hallMirror*vec4(hallPosition,1.);
 vec2 screen=tileClip.xy/max(.001,tileClip.w)*.5+.5;
 vec3 eye=normalize(cameraPosition-hallPosition);
 float graz=1.-clamp(dot(eye,inverseTransformDirection(normal,viewMatrix)),0.,1.);
 float fade=smoothstep(.0,.045,min(min(screen.x,screen.y),min(1.-screen.x,1.-screen.y)));
 // The same stone UV drives the broad polished patches and the fine scuff.
 // Preserve the local floor joints. Low-pass the polish, not the whole floor.
 float patina=.133;
 #ifdef USE_MAP
  patina=texture2D(map,vMapUv,3.18).r;
 #endif
 float wear=smoothstep(.084,.191,patina);
 float fleck=smoothstep(.052,.080,diffuseColor.r);
 // Polishing close to the outer threshold fades into less-exposed brick.
 float sill=1.-smoothstep(10.20,11.15,room.y);
 float polish=.84*wear+.16*fleck;
 float lod=4.15-1.43*graz-.85*polish-.23*sill;
 vec3 shine=textureLod(hallGloss,screen,lod).rgb;
 // The planar texture is 8-bit. Recover some sky radiance only where a
 // reflected opening is visible, retaining the dark joints and frames.
 float sky=smoothstep(.18,.58,shine.b)*smoothstep(-.04,.06,shine.b-shine.r);
 float fresnel=.038+.45*pow(graz,5.);
 vec3 spec=shine*mix(vec3(1.),vec3(1.25,1.90,2.56),sky);
 float finish=mix(.32,1.91,polish)*mix(1.,mix(.55,1.30,sill),sky);
 // Restrict the sky lobe to the solid angle of the lake opening. The
 // reflected view still supplies all intervening frames and actual colours.
 vec3 ray=reflect(-hallLocal(eye),Nroom);
 float rayLength=max(room.y-9.46,0.)/max(.04,-ray.y);
 float aperture=abs(room.x+rayLength*ray.x);
 float cone=.32+.32*rayLength;
 // The south-facing opening admits direct morning light onto the side
 // plaster only. The court is in shade, with diffuse wall bounce.
 float lakeSide=smoothstep(.05,.48,-ray.y);
 finish*=mix(.64,1.,lakeSide);
 float edgeLoss=smoothstep(1.64-cone,1.64+cone,aperture);
 finish*=1.-.70*edgeLoss*sky*smoothstep(.10,.44,-ray.y);
 // Preserve the warm reflection of directly lit plaster beside the opening.
 float plaster=smoothstep(.018,.145,shine.r)*(1.-smoothstep(-.01,.035,shine.b-shine.r));
 spec*=mix(vec3(1.),vec3(3.48,2.99,1.15),plaster*lakeSide);
 float top=clamp(Nroom.z,0.,1.);
 // Diffuse return near the opening is separate from the reflected image.
 outgoingLight*=1.-.29*top*(1.-smoothstep(.08,.38,L.r));
 outgoingLight+=spec*finish*fresnel*fade*access*top;
`;
// The source atlas has vertical fibres, including on horizontal members.
// Project it in the existing facade frame, with matching fine relief.
// R and G store the cosine-weighted hemisphere visible at the inset and
// the rail. B stores the projecting wood in the same facade coordinates.
// The six 865.5 mm bays match on both wings of the ground floor.
const baySampling=`
 uniform sampler2D bayMap;
 uniform bool bayReady;
 vec2 bayUV(vec3 p){return vec2((abs(p.x)-2.832)/.8655,(p.z-1.13)/3.462);}
 bool sideBay(vec3 p){
  return bayReady&&abs(p.x)>2.832&&abs(p.x)<8.025&&p.z>1.19&&p.z<4.54&&p.y>9.229&&p.y<9.306;
 }
`;
function bindBay(s,h){
 s.uniforms.bayMap={value:h.bay};
 s.uniforms.bayReady={value:!!h.bay};
 s.fragmentShader=baySampling+s.fragmentShader
}
function facade(base,h,foot,mixed=false){
 const m=base.clone();
 const axis=base.name.includes('横枋')?1:base.name.includes('进深木')?2:0;
 const dark=base.name.includes('乌木'),stone=base===foot;
 m.color.setRGB(...(foot?[.147,.049,.028]:dark?[.076,.031,.024]:[.103,.040,.029]));
 m.roughness=stone?.73:foot?.61:.60;
 m.bumpScale=stone?.00045:.00013;
 m.customProgramCacheKey=()=>mixed?'hall-mixed-post':stone?'hall-base':foot?'hall-post':'hall-rail-'+axis;
 m.onBeforeCompile=s=>{
  if(mixed||stone)s.uniforms.baseStone={value:foot.map};
  if(!foot){
   bindBay(s,h);
   s.uniforms.houseGrid={value:h.grid};
   s.fragmentShader='uniform highp sampler3D houseGrid;\n'+s.fragmentShader;
  }
  s.vertexShader='varying vec3 part;\n'+s.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec3 delta=(modelMatrix*vec4(position,1.)).xyz-vec3(-14.1,0.,-866.);
   part=vec3(dot(delta.xz,vec2(.75470958,-.65605903)),dot(delta.xz,vec2(-.65605903,-.75470958)),delta.y);
   vec2 timberUv=${['vec2(part.x+.73*part.y,part.z)','vec2(part.z+.71*part.y,part.x)','vec2(part.z+.71*part.x,part.y)'][axis]}*vec2(.45,-.35);
   ${foot&&!stone?`
   // Project around each shaft. The previous planar map collapsed to a
   // near-constant coordinate on the front facet of the western post.
   vec2 radius=part.xy-vec2(sign(part.x)*(abs(part.x)<5.?3.:7.95),8.10);
   float arc=.5+atan(radius.x,-radius.y)*.1591549431;
   if(abs(radius.x)<.001&&radius.y>0.){
    vec3 n=mat3(modelMatrix)*normal;
    arc=step(0.,dot(n.xz,vec2(.75470958,-.65605903)));
   }
   timberUv=vec2(arc,-.385*part.z);
   `:''}
   vMapUv=timberUv;
   vBumpMapUv=timberUv;
  `);
  s.fragmentShader='varying vec3 part;\n'+(mixed||stone?'uniform sampler2D baseStone;\n':'')+s.fragmentShader.replace('#include <map_fragment>',`
   float grain=texture2D(map,vMapUv).r;
   float stain=texture2D(map,vMapUv,3.8).r;
   float tint=clamp(3.9*(grain-.05)+6.6*(stain-.05),-.35,.36);
   ${foot&&!stone?`
   float broad=texture2D(map,vMapUv*vec2(1.,.39)+vec2(.31,.08),2.35).r;
   tint=clamp(3.4*(grain-.052)+3.1*(stain-.052)+4.9*(broad-.053),-.38,.34);
   `:''}
   diffuseColor.rgb*=1.+tint;
   ${foot?`
   // Older meshes mixed shaft and base faces. In corrected meshes keep the assigned material.
   // The actual octagonal stone top is 1.120 m above the datum.
   float distanceToTop=part.z-1.1201;
   ${mixed||stone?`
   ${mixed?'if(distanceToTop<=0.)':''}{

    vec2 uv=vec2(part.x,part.y+part.z);
    float marble=texture2D(baseStone,uv*.51).r;
    float radius=length(vec2(min(abs(abs(part.x)-3.),abs(abs(part.x)-7.95)),part.y-8.10));
    diffuseColor.rgb=vec3(.145,.138,.126)*clamp(.70+2.*marble,.78,1.4)*(.52+.48*smoothstep(.145,.214,radius));
   }
   ${mixed?'else':''}`:''}
   ${stone?'':'diffuseColor.rgb*=1.-.49*exp(-max(0.,distanceToTop)*36.);'}
   `:`
   diffuseColor.rgb*=1.-.43*exp(-max(part.z-1.02,0.)*23.);
   `}
  `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   ${stone?'':'roughnessFactor+=clamp((grain-stain)*1.87,-.11,.11);'}
  `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   ${foot?`
   // Form a short transition at the eight real arrises. The top and bottom
   // faces retain their flat normals. The silhouette stays octagonal.
   vec2 postCentre=vec2(sign(part.x)*(abs(part.x)<5.?3.:7.95),8.10);
   vec2 radial=(part.xy-postCentre)/max(.0001,length(part.xy-postCentre));
   vec3 circle=vec3(dot(radial,vec2(.75470958,-.65605903)),0.,dot(radial,vec2(-.65605903,-.75470958)));
   vec3 sideNormal=normalize(mat3(viewMatrix)*circle);
   float strength=${stone?'.37':'.73'}*smoothstep(.001,.074,1.-dot(normal,sideNormal));
   normal=normalize(mix(normal,sideNormal,strength*smoothstep(.74,.9,dot(normal,sideNormal))));
   `:''}
  `).replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   // Cool broad return on the exposed side of the painted wood.
   vec3 outside=inverseTransformDirection(normal,viewMatrix);
   float face=max(0.,dot(outside,vec3(.65605903,0.,.75470958)));
   float lower=1.-.74*smoothstep(3.8,4.85,part.z);
   float lake=1.-smoothstep(9.32,9.9,part.y);
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.165,.265,.48)*(.4+.60*face)*lower*lake;
   ${foot?`
   // Foot and shaft meet at 1.12 m, the base sits on the 1.02 m landing.
   float lowerEdge=1.-.42*exp(-max(0.,part.z-1.02)*33.);
   reflectedLight.directDiffuse*=lowerEdge;
   reflectedLight.indirectDiffuse*=lowerEdge;
   `:`
   if(sideBay(part)){
    vec2 visibility=texture2D(bayMap,bayUV(part)).rg;
    float recess=smoothstep(9.249,9.285,part.y);
    float shade=mix(visibility.g,visibility.r,recess);
    float cover=(1.-shade)*(.32+.50*face);
    reflectedLight.indirectDiffuse*=1.-.93*cover;
    reflectedLight.directDiffuse*=1.-.56*cover;
    reflectedLight.directSpecular*=1.-.61*cover;
   }
   // Use the room probes on the inward faces of the open sashes and jambs.
   float inner=smoothstep(9.30,9.53,part.y)*(1.-smoothstep(10.13,10.46,part.y));
   inner*=(1.-smoothstep(2.49,2.83,abs(part.x)))*lower;
   if(inner>0.){
    vec3 nr=vec3(dot(outside.xz,vec2(.75470958,-.65605903)),dot(outside.xz,vec2(-.65605903,-.75470958)),outside.y);
    vec3 samplePoint=part+.18*nr;
    samplePoint.y=max(samplePoint.y,10.25);
    vec4 sky=texture(houseGrid,(samplePoint-vec3(-3.5,9.,.75))/vec3(7.,8.5,4.5));
    float open=sky.r*(.52-.27*nr.y)+sky.g*.44+sky.a*.21;
    float rail=1.-smoothstep(1.22,1.30,part.z);
    float feet=1.-.49*exp(-max(0.,part.z-1.044)*27.);
    float hinge=1.-.42*exp(-max(0.,10.08-part.y)*9.);
    float aperture=(1.-smoothstep(1.61,1.78,abs(part.x)))*.52+.48;
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.89,.96,1.08)*open*inner*mix(hinge,feet*aperture,rail);
    reflectedLight.indirectDiffuse*=mix(1.,feet,rail);
   }
   `}
  `);
 };
 return m;
}
// The static dome carries the master's display-referred upper hemisphere.
// Sample it in reflection space. A soft cone clips against the actual
// ground-floor eave, four posts and terrace instead of rendering the lake again.
const glass=`
 vec3 eye=normalize(cameraPosition-hallPosition);
 vec3 normalWorld=inverseTransformDirection(normal,viewMatrix);
 vec3 reflectedRay=reflect(-eye,normalWorld);
 vec3 ray=hallLocal(reflectedRay);
 float exterior=smoothstep(.22,.78,-Nroom.y)*(1.-smoothstep(4.46,5.02,room.z));
 if(exterior>0.&&paneSkyLoaded){
  float g=1.-clamp(dot(eye,normalWorld),0.,1.);
  float fresnel=.043+.61*pow(g,5.);
  float spread=.58*roughness*roughness;
  vec2 dome=vec2(.5-atan(-reflectedRay.z,reflectedRay.x)*.1591549431,
                 asin(clamp(reflectedRay.y,0.,1.))*.6366197724);
  vec2 blur=spread*vec2(.16,.43);
  vec3 sky=.50*texture2D(paneSky,dome).rgb+
      .25*(texture2D(paneSky,dome+blur).rgb+texture2D(paneSky,dome-blur).rgb);
  float slope=max(.08,-ray.y);
  float postRun=max(.0,room.y-8.10)/slope;
  float postX=abs(room.x+postRun*ray.x);
  float gap=min(abs(postX-3.),abs(postX-7.95))*slope;
  float edge=.05+postRun*spread;
  float post=1.-smoothstep(.146-edge,.146+edge,gap);
  float eaveRun=max(.0,room.y-6.76)/slope;
  float eaveZ=room.z+eaveRun*ray.z;
  float cone=spread*eaveRun+.035;
  float openSky=1.-smoothstep(4.88-cone,4.88+cone,eaveZ);
  float terraceZ=room.z+(room.y/slope)*ray.z;
  float down=smoothstep(.76,1.14+spread*room.y,terraceZ);
  float warm=1.-smoothstep(-.1,.095,ray.z);
  vec3 horizon=mix(vec3(.81,1.,1.20),vec3(1.15,1.07,.89),warm);
  float bay=1.-smoothstep(2.63,2.87,abs(room.x));
  // Restore display compression in the sunlit upper hemisphere.
  float flux=mix(4.94,11.8,bay)*fresnel;
  flux*=mix(1.,.71,smoothstep(.08,.29,g)*bay);
  float visibility=openSky*(.12+.88*down)*(1.-.86*post);
  vec3 radiance=sky*horizon*flux*visibility;
  radiance+=vec3(.067,.026,.012)*post*openSky;
  // A sight line through the central pane can hit the sunlit west plaster.
  // Project back to the clear doorway and attenuate with the wall probe.
  vec3 through=-hallLocal(eye),sun=hallLocal(paneSun);
  if(through.x<-.04&&sun.y<-.05&&bay>.0){
   vec3 wall=room+through*((-2.797-room.x)/through.x);
   vec3 entry=wall+sun*((9.32-wall.y)/sun.y);
   float reveal=smoothstep(10.07,10.18,wall.y)*(1.-smoothstep(16.1,16.34,wall.y));
   reveal*=smoothstep(1.49,1.65,wall.z)*(1.-smoothstep(4.20,4.32,wall.z));
   float clear=1.-smoothstep(1.43,1.73,abs(entry.x));
   clear*=1.-smoothstep(4.2,4.42,entry.z);
   vec3 samplePos=(wall-vec3(-3.64,9.,.75))/vec3(7.,8.5,4.5);
   float accessToLake=texture(hallGrid,samplePos).r;
   float light=smoothstep(.09,.218,accessToLake);
   // The highlight falls away as the line of sight grazes the plaster.
   light*=smoothstep(.08,.48,-through.x);
   vec3 plaster=vec3(.286,.214,.084)*light*(1.-.71*post);
   radiance=mix(radiance,plaster,bay*reveal*clear);
  }
  // The reflected sightline leaves the 9.3005 m pane through the actual
  // lattice. Integrate over its depth and blur according to glass roughness.
  if(sideBay(room)){
   vec3 path=ray/max(.16,-ray.y);
   float nearWood=texture2D(bayMap,bayUV(room+.024*path),1.15).b;
   float farWood=texture2D(bayMap,bayUV(room+.052*path),1.43).b;
   float aperture=texture2D(bayMap,bayUV(room)).r;
   radiance*=mix(.62,1.,aperture)*(1.-.60*max(nearWood,farWood));
  }else if(bay>.95){
   // Edge distances within the two fixed central lights.
   float edgeGap=min(min(abs(room.x)-1.7315,2.4965-abs(room.x)),min(room.z-1.309,4.359-room.z));
   radiance*=1.-.52*exp(-max(0.,edgeGap)*21.);
  }
  outgoingLight=mix(outgoingLight,outgoingLight*vec3(.50,.68,.89)+radiance,exterior);
 }
`;
function setup(base,h){
 const m=base.clone(),name=m.name;
 const stone=/地面方砖/.test(name),wall=/石灰|屏心|plaster/.test(name),wood=/乌木|栗壳红|ping_wood_dark/.test(name);
 if(stone||wall||wood)m.bumpScale=stone?.00043:wall?.000075:.00028;
 const glazing=/御书楼 · 湖向窗光|御书楼 · 窗影/.test(name);
 if(glazing)m.roughness=.34;
 const opal=name.includes('乳白玻璃');
 if(opal)m.emissive.setRGB(1.85,1.36,.81);
 const deck=/粉灰方石|灰粉砂岩|湖台 · 灰红铺石|湖台 · 沿口浅石/.test(name);
 if(deck)m.bumpScale=.00075;
 const mirror=stone&&h.inside;
 const kind=glazing?'glass':opal?'opal':deck?'platform':mirror?'tile':stone?'matteTile':wall?'lime':wood?'wood':'other';
 m.customProgramCacheKey=()=> 'hall-'+kind;
 m.onBeforeCompile=shader=>{
  shader.uniforms.hallGrid={value:h.grid};shader.uniforms.roomTime=season;
  if(glazing){
   bindBay(shader,h);
   const dome=h.node.children.find(o=>o.name==='天光')?.material?.uniforms;
   shader.uniforms.paneSky=dome?.map||{value:null};
   shader.uniforms.paneSkyLoaded=dome?.loaded||{value:false};
   shader.uniforms.paneSun=dome?.sun||{value:new T.Vector3()};
  }
  if(mirror){shader.uniforms.hallGloss={value:h.target.texture};shader.uniforms.hallMirror={value:h.projection}}
  shader.vertexShader='varying vec3 hallPosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec4 hallVertex=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    hallVertex=instanceMatrix*hallVertex;
   #endif
   hallPosition=(modelMatrix*hallVertex).xyz;
  `);
  if(wood){
   // The albedo scan has vertical fibres. Preserve the original UVs for
   // freestanding exhibits. Follow each structural span in the ceiling.
   shader.uniforms.span={value:name==='ping_wood_dark'?3:name.includes('进深木')?2:name.includes('横枋')?1:0};
   shader.vertexShader='uniform int span;\n'+shader.vertexShader.replace('hallPosition=(modelMatrix*hallVertex).xyz;',`
    hallPosition=(modelMatrix*hallVertex).xyz;
    vec3 d=hallPosition-vec3(-14.1,0.,-866.);
    vec3 r=vec3(dot(d.xz,vec2(.75470958,-.65605903)),dot(d.xz,vec2(-.65605903,-.75470958)),d.y);
    if(span>0&&r.z>4.25&&(span!=3||abs(r.z-4.65)<.003)){
     vec2 grain=span==1?vec2(r.z-.8*r.y,r.x):vec2(r.x+.8*r.z,r.y);
     vMapUv=grain*vec2(.61,-.32);
     vBumpMapUv=vMapUv;
    }
   `);
  }
  let f=start+(mirror?'uniform sampler2D hallGloss; uniform mat4 hallMirror;\n':'')+shader.fragmentShader;
  if(wood){
   // Only point-light paths that actually cross the rear wall encounter
   // this aperture. Existing indoor lamps and the sunlight stay untouched.
   // GLSL scopes survive Three's unrolling of the point-light loop.
   const sample='getPointLightInfo( pointLight, geometryPosition, directLight );';
   const lamps=T.ShaderChunk.lights_fragment_begin.replace(sample,sample+`
    {
     vec3 here=hallLocal(hallPosition-vec3(-14.1,0.,-866.));
     vec3 path=hallLocal((pointLight.position-geometryPosition)*mat3(viewMatrix));
     if(here.y<16.78&&here.y+path.y>16.78){
      vec2 hit=here.xz+path.xz*((16.78-here.y)/path.y);
      float pass=1.-smoothstep(1.30,1.60,length(hit-vec2(0.,2.23)));
      directLight.color*=pass;
     }
    }`);
   f=f.replace('#include <lights_fragment_begin>',lamps);
  }
  // Remap only the baked albedo. Preserve UVs, seams, metallic and glancing response.
  const albedo=deck?'mix(vec3(.251,.270,.3),diffuseColor.rgb*vec3(.89,1.,1.15),.50)':wall?'mix(vec3(.498,.466,.419),diffuseColor.rgb,.15)':stone?'mix(vec3(.051,.053,.055),diffuseColor.rgb,.125)':wood?'mix(vec3(.028,.019,.016),diffuseColor.rgb,.33)':null;
  if(deck)f=f.replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   float planeUp=max(0.,inverseTransformDirection(normal,viewMatrix).y);
   reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.45,.595,.785)*planeUp;
   `);
  if(albedo)f=f.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb='+albedo+';');
  if(glazing)f='uniform sampler2D paneSky; uniform bool paneSkyLoaded; uniform vec3 paneSun;\n'+f;
  // Both frosted covers have 48 vertices on the actual 67.1 mm rim.
  // The backing and retaining ring restrict emission towards the edge.
  if(opal)f=f.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float r=min(distance(hallPosition,vec3(-22.31348,4.18728,-872.61124)),distance(hallPosition,vec3(-19.50382,4.18728,-875.05368)))/.0671;
   totalEmissiveRadiance*=mix(2.8,.17,smoothstep(.12,1.,r));
   `);
  // Short range sky occlusion under the four lamp feet on the open terrace.
  if(deck)f=f.replace('#include <aomap_fragment>',`#include <aomap_fragment>
   vec2 xy=hallPosition.xz;
   float radius=min(min(distance(xy,vec2(-25.5154,-856.52724)),distance(xy,vec2(-18.33812,-862.76637))),
      min(distance(xy,vec2(-10.30801,-869.74683)),distance(xy,vec2(-3.13072,-875.98596))));
   float contact=1.-.43*exp(-max(0.,radius-.125)*5.3)-.34*exp(-max(0.,radius-.125)*26.);
   reflectedLight.indirectDiffuse*=contact;
   `);
  shader.fragmentShader=f.replace('#include <opaque_fragment>',indirect(wood,wall,h.inside)+(mirror?floor:'')+(stone?contact:'')+(glazing?glass:'')+'\n #include <opaque_fragment>');
 };
 return m
}
// Understory at the back of the Moon Gate. Keep the two soil materials and the
// base DSM grass in one linear albedo range wherever their ground patches meet.
function courtMaterial(base,kind){
 const m=base.clone();
 m.customProgramCacheKey=()=> 'hall-yard-'+kind;
 m.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 yardWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec4 yardPoint=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    yardPoint=instanceMatrix*yardPoint;
   #endif
   yardWorld=(modelMatrix*yardPoint).xyz;
  `);
  let f='varying vec3 yardWorld;\n'+shader.fragmentShader;
  const lo=kind==='moss'?'vec3(.048,.063,.018)':'vec3(.052,.041,.022)';
  const hi=kind==='moss'?'vec3(.123,.165,.048)':'vec3(.186,.145,.091)';
  const weight=kind==='moss'?'.61':'.69';
  const ground=['dsm','soil','moss'].includes(kind);
  const contact=ground||kind==='street';
  f=f.replace('#include <map_fragment>',`#include <map_fragment>
   vec2 yardOffset=yardWorld.xz-vec2(-14.1,-866.);
   vec2 yard=vec2(dot(yardOffset,vec2(.75470958,-.65605903)),dot(yardOffset,vec2(-.65605903,-.75470958)));
   float inside=smoothstep(26.,35.,yard.y)*(1.-smoothstep(61.,68.,yard.y))*(1.-smoothstep(43.,52.,abs(yard.x)));
   ${ground?`
    float damp=.5+.18*sin(yard.x*.83+sin(yard.y*1.21))+.19*sin(yard.y*1.38+yard.x*.61)+.09*cos(yard.y*3.1-yard.x*1.8);
    vec3 albedo=${kind==='dsm'?'vec3(.045,.034,.019)':'diffuseColor.rgb'};
    vec3 floorColor=mix(albedo,mix(${lo},${hi},damp),${weight});
    diffuseColor.rgb=mix(diffuseColor.rgb,floorColor,${kind==='dsm'?'inside':'1.'});
    `:''}
  `);
  // Cool, diffuse aerial light over the grove. Optical depth follows distance,
  // not screen position, and is applied before the shared ACES transform.
  f=f.replace('#include <opaque_fragment>',`
   float pathLength=length(cameraPosition-yardWorld);
   float sky=1.-exp(-.00098*min(68.,pathLength));
   float weight=${kind==='dsm'?'inside':'1.'};
   vec3 skylit=mix(outgoingLight,vec3(.28,.56,.89),sky);
   ${contact?`
    // Base centres and median lower trunk radii from native camphor placements.
    // Only approximate the local occlusion missing outside the 15 m shadow tile.
    vec2 u=yardWorld.xz;
    float d=min(min(distance(u,vec2(-39.94031,-908.77039))-.598,distance(u,vec2(-34.42521,-896.34576))-.585),
      min(min(distance(u,vec2(-39.23963,-910.06653))-.414,distance(u,vec2(-49.32951,-920.51819))-.422),
          min(distance(u,vec2(-28.76026,-899.63147))-.341,distance(u,vec2(-39.06036,-888.87573))-.486)));
    float collar=exp(-max(0.,d)*2.25);
    skylit*=1.-.39*collar;
   `:''}
   outgoingLight=mix(outgoingLight,skylit,weight);
   #include <opaque_fragment>
  `);
  shader.fragmentShader=f
 };
 return m
}
function court(node,h){
 const apply=(o,kind)=>{
  const prev=o.material;
  if(!h.materials.has(prev))h.materials.set(prev,courtMaterial(prev,kind));
  if(kind==='dsm')h.retained.push([o,prev]);
  o.material=h.materials.get(prev)
 };
 for(const o of node.children){
  const id=Number(o.userData.original);
  if(id===178||id===181)apply(o,o.material.name.endsWith('苔毡')?'moss':'soil');
  else if(id===179||id===182||id>=113&&id<=115)apply(o,'street');
  else if((id>=159&&id<=177)||(id>=180&&id<=187)||(id>=500&&id<=511)||(id>=514&&id<=525))apply(o,'yard');
 }
 h.view.glb?.traverseVisible(o=>{if(o.isMesh&&o.name.includes('湖盆')&&o.material.name==='岸草 · 结缕草')apply(o,'dsm')})
}

export class Hall{
 constructor(view,node,data,key){
  this.view=view;this.node=node;
  this.grid=new T.Data3DTexture(data.grid,56,68,36);
  this.bay=data.bay?new T.Texture(data.bay):null;
  if(this.bay){
   this.bay.flipY=false;this.bay.wrapS=T.RepeatWrapping;
   this.bay.needsUpdate=true;
  }
  this.grid.format=T.RGBAFormat;this.grid.minFilter=this.grid.magFilter=T.LinearFilter;
  this.grid.unpackAlignment=1;this.grid.needsUpdate=true;
  this.floor=[];this.materials=new Map();
  this.projection=new T.Matrix4();this.eye=new T.PerspectiveCamera();
  this.target=new T.WebGLRenderTarget(256,192,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  this.target.texture.generateMipmaps=true;
  this.target.texture.minFilter=T.LinearMipmapLinearFilter;
  this.retained=[];
  if(key==='G1'||key==='G3')court(node,this);
  this.inside=key==='G1'||key==='G2';
  const post=node.children.find(o=>o.userData.original===77&&o.material.name==='ping_red_column')?.material;
  const base=node.children.find(o=>o.userData.original===77&&o.material.name==='ping_stone_base');
  const foot=base?.material;
  if(base&&!base.geometry.boundingBox)base.geometry.computeBoundingBox();
  const mixed=base&&base.geometry.boundingBox.max.y>1.13;
  for(const o of node.children){
   const id=Number(o.userData.original);
   if(id===75){
    if(!this.materials.has(o.material))this.materials.set(o.material,terraceMaterial(o.material,false,true));
    o.material=this.materials.get(o.material);
    continue
   }
   if(id===77&&post&&foot){
    const surface=mixed?post:o.material;
    if(!this.materials.has(surface))this.materials.set(surface,facade(surface,this,foot,mixed));
    o.material=this.materials.get(surface);
    continue
   }
   if(id===78||id===121||id===122||id===287||id===390||id===391||id===393||id===395){
    const slot=(id===391?'skirt-':'facade-')+o.material.id;
    if(!this.materials.has(slot)){
     const m=facade(o.material,this);
     if(id===391){
      // Six recessed panels on either side, 0.8653 m centres. The
      // projecting stiles screen the lake-facing surface at grazing light.
      const bind=m.onBeforeCompile;
      m.customProgramCacheKey=()=> 'hall-panel';
      m.onBeforeCompile=s=>{
       bind(s);
       s.uniforms.panelSun=node.children.find(o=>o.name==='天光')?.material?.uniforms?.sun||{value:new T.Vector3()};
       s.fragmentShader='uniform vec3 panelSun;\n'+s.fragmentShader.replace('#include <opaque_fragment>', `
        float along=dot(panelSun.xz,vec2(.75470958,-.65605903));
        float depth=dot(panelSun.xz,vec2(.65605903,.75470958));
        float centre=mod(abs(part.x)-2.832,.8655)-.43275;
        float gap=.370-sign(part.x*along)*centre;
        float reach=clamp((part.y-9.198)*abs(along)/max(.12,depth),.0,.37);
        float shelter=1.-smoothstep(reach-.025,reach+.025,gap);
        // Limit the loss to the illuminated recess; the reverse face is unchanged.
        float front=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float recess=.19*smoothstep(.024,.095,outgoingLight.r)*smoothstep(.56,.81,front);
        outgoingLight*=1.-mix(recess,.50,shelter)*face;
        #include <opaque_fragment>
       `);
      }
     }
     this.materials.set(slot,m)
    }
    o.material=this.materials.get(slot);
    continue
   }
   if(id===133&&flagMaterial(o.material))continue;
   if(!(id===133||id===76||id===128||id===140||(id>=390&&id<=395)||(id>=408&&id<=430)))continue;
   if(id===412&&this.inside)this.floor.push(o);
   if(!this.materials.has(o.material))this.materials.set(o.material,setup(o.material,this));
   o.material=this.materials.get(o.material)
  }
 }
 update(lake){
  const {renderer,scene,camera}=this.view;
  const level=1.044;
  if(!this.floor.length||camera.position.y<=level+.01||!this.inside)return;
  const c=this.eye;
  c.position.copy(camera.position);c.position.y=2*level-c.position.y;
  const dir=camera.getWorldDirection(new T.Vector3());dir.y*=-1;
  c.up.set(0,1,0).applyQuaternion(camera.quaternion);c.up.y*=-1;c.lookAt(dir.add(c.position));
  c.projectionMatrix.copy(camera.projectionMatrix);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld();
  this.projection.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
  const old=renderer.getRenderTarget(),planes=renderer.clippingPlanes;
  // The lake has its own custom water shader and does not obey the floor clip plane.
  // From below the floor it would otherwise cover the entire reflected doorway.
  const waterVisible=lake?.visible;
  if(lake)lake.visible=false;
  for(let f of this.floor)f.visible=false;
  try{
   renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),-level+.002)];
   renderer.setRenderTarget(this.target);renderer.render(scene,c);
  }finally{
   if(lake)lake.visible=waterVisible;
   for(let f of this.floor)f.visible=true;
   renderer.setRenderTarget(old);renderer.clippingPlanes=planes;
  }
 }
 dispose(){for(const [o,prev] of this.retained)o.material=prev;this.bay?.dispose();this.grid.dispose();this.target.dispose();for(const m of this.materials.values())m.dispose()}
}

// Reconnect split GLB normals and UV seams for the individual terrace flags.
// Only shading data is added. Every stone keeps its actual joints and bevel.
const flagMaterial = m => /粉灰方石|灰粉砂岩|湖台 · 灰红铺石|湖台 · 沿口浅石/.test(m.name);
function stoneBounds(g) {
 const p=g.attributes.position,idx=g.index.array;
 const parents=new Uint32Array(p.count),weld=new Map(),boxes=new Map();
 for(let i=0;i<p.count;i++){
  // Quantize well below the narrowest joint (6 mm). Pack to avoid per-vertex strings.
  const k=(Math.round(p.getX(i)*10000)*1e6+Math.round(p.getZ(i)*10000))*10000+Math.round(p.getY(i)*10000);
  if(!weld.has(k))weld.set(k,i);
  parents[i]=weld.get(k)
 }
 function root(i){while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i]}return i}
 for(let j=0;j<idx.length;j+=3){
  const i=root(idx[j]);
  parents[root(idx[j+1])]=i;parents[root(idx[j+2])]=i
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)+14.1,z=p.getZ(i)+866;
  const a=x*.75470958-z*.65605903,b=-x*.65605903-z*.75470958;
  const key=root(i);if(!boxes.has(key))boxes.set(key,[a,b,a,b]);
  const r=boxes.get(key);
  r[0]=Math.min(r[0],a);r[1]=Math.min(r[1],b);r[2]=Math.max(r[2],a);r[3]=Math.max(r[3],b)
 }
 const attrs=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++)attrs.set(boxes.get(root(i)),4*i);
 g.setAttribute('slabBounds',new T.BufferAttribute(attrs,4));
 g.userData.slabCount=boxes.size
}

const landingMats=new WeakMap();
export function dressTerrace(id,parts){
 for(const part of parts){
  const [g,base]=part,flag=id===133&&flagMaterial(base);
  if(!flag&&id!==75)continue;
  if(flag)stoneBounds(g);
  if(landingMats.has(base)){part[1]=landingMats.get(base);continue}
  const m=terraceMaterial(base,flag);
  landingMats.set(base,m);part[1]=m
 }
}
function terraceMaterial(base,flag,close=false){
  const m=base.clone();m.bumpScale=flag?.001:0;
  if(!flag)m.bumpMap=null;
  m.roughness=flag?.565:.68;
  m.customProgramCacheKey=()=>flag?'lake-terrace-flags':close?'hall-granite-close':'hall-granite-steps';
  m.onBeforeCompile=shader=>{
   const coord='varying vec3 apron;\n'+(flag?'varying vec4 slab;\n':'');
   shader.vertexShader=coord+(flag?'attribute vec4 slabBounds;\n':'')+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec3 t=(modelMatrix*vec4(transformed,1.)).xyz-vec3(-14.1,0.,-866.);
    apron=vec3(dot(t.xz,vec2(.75470958,-.65605903)),dot(t.xz,vec2(-.65605903,-.75470958)),t.y);
    ${flag?'slab=slabBounds;':''}
   `);
   let f=coord+shader.fragmentShader;
   if(close&&!flag){
    // Reproject each soft-shadow tap onto the receiving plane. On the
    // sun-facing risers a single shadow texel spans ~28 mm of depth.
    // The original shadow coordinates, bias, filter and tap weights stay.
    const varying='varying vec2 riserSlope;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <shadowmap_vertex>',`
     #include <shadowmap_vertex>
     riserSlope=vec2(0.);
     #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      vec3 towardLake=vec3(.65605903,0.,.75470958);
      if(dot(shadowWorldNormal,towardLake)>.995){
       mat3 project=mat3(directionalShadowMatrix[0]);
       vec3 across=project*vec3(.75470958,0.,-.65605903);
       vec3 up=project*vec3(0.,1.,0.);
       vec3 plane=cross(across,up);
       if(abs(plane.z)>1e-8)riserSlope=-plane.xy/plane.z;
      }
     #endif
    `);
    const shadows=T.ShaderChunk.shadowmap_pars_fragment
     .replace('float getShadow(',`
      float riserCompare(sampler2D depths,vec2 centre,vec2 tap,float depth){
       return texture2DCompare(depths,tap,depth+dot(riserSlope,tap-centre));
      }
      float getShadow(`)
     .replaceAll('texture2DCompare( shadowMap, uv','riserCompare( shadowMap, shadowCoord.xy, uv');
    f=varying+f.replace('#include <shadowmap_pars_fragment>',shadows);
   }
   if(flag){
    f=f.replace('#include <map_fragment>',`
      #include <map_fragment>
      // The native Blender material varies by island and darkens toward the water.
      vec2 centre=(slab.xy+slab.zw)*.5;
      float variation=fract(dot(centre,vec2(7.274,3.143)));
      vec2 rim=min(apron.xy-slab.xy,slab.zw-apron.xy);
      float join=min(rim.x,rim.y);
      float edgeSoft=min(.048,fwidth(join));
      float seat=smoothstep(.001,.017+edgeSoft,join);
      float damp=(1.-smoothstep(-.85,3.15,apron.y))*(1.-variation*.55);
      vec3 field=mix(vec3(.22,.216,.22),diffuseColor.rgb*vec3(.97,.96,1.01),.48);
      diffuseColor.rgb=field*mix(.83,1.16,variation)*mix(.735,1.,seat)*mix(1.,.60,damp);
      `);
    f=f.replace('#include <lights_fragment_end>',`
      #include <lights_fragment_end>
      float up=max(0.,inverseTransformDirection(normal,viewMatrix).y);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.39,.51,.65)*up;
      `);
    f=f.replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      vec2 xy=apron.xy;
      float foot=length(vec2(min(abs(abs(xy.x)-14.83),abs(abs(xy.x)-5.32)),xy.y-.34));
      float contact=1.-.43*exp(-max(0.,foot-.125)*5.3)-.34*exp(-max(0.,foot-.125)*26.);
      reflectedLight.indirectDiffuse*=contact;
      `);
   }else{
    // The old scan contains a complete wall running diagonally across each
    // stair. Sample alternate row centres, retaining the original stone grain.
    f=f.replace('#include <map_fragment>',`
     vec2 uv=vec2(apron.x*.41,apron.y*.43+apron.z*.64);
     vec3 bed=vec3(.148);
     #ifdef USE_MAP
      float edge=abs(fract(10.*uv.y)-.5);
      vec3 a=texture2D(map,uv).rgb,b=texture2D(map,uv+vec2(.41,.05)).rgb;
      bed=mix(a,b,smoothstep(.15,.33,edge));
     #endif
     float grain=clamp(dot(bed,vec3(.3,.55,.15))/.108,.4,1.85);
     float riser=min(abs(apron.y-7.55),min(abs(apron.y-7.2),abs(apron.y-6.85)));
     float atStep=1.-smoothstep(1.65,1.72,abs(apron.x));
     float returnLight=exp(-riser*21.)*atStep;
     diffuseColor.rgb=vec3(.22,.224,.232)*mix(1.,grain,.36)*(.97+.08*returnLight);
     `);
    f=f.replace('#include <aomap_fragment>',`
     #include <aomap_fragment>
     float under=max(0.,inverseTransformDirection(normal,viewMatrix).y);
     ${close?`
     vec2 d=abs(vec2(min(abs(abs(apron.x)-3.),abs(abs(apron.x)-7.95)),apron.y-8.1));
     // Exact supporting planes of the 246.5 mm circumradius octagon.
     float baseContact=max(0.,dot(vec2(max(d.x,d.y),min(d.x,d.y)),vec2(.92388,.38268))-.22775);
     float collar=.60*exp(-baseContact*51.)+.28*exp(-baseContact*9.);
     float sill=.50*exp(-abs(apron.y-9.23)*9.)*(1.-smoothstep(8.,8.3,abs(apron.x)));
     float contact=max(collar,sill)*under;
     reflectedLight.indirectDiffuse*=1.-contact;
     reflectedLight.directDiffuse*=1.-.76*contact;
     `:`
     float baseContact=max(0.,length(vec2(min(abs(abs(apron.x)-3.),abs(abs(apron.x)-7.95)),apron.y-8.1))-.19);
     reflectedLight.indirectDiffuse*=1.-.52*exp(-baseContact*8.)*under;
     `}
     `);
   }
   shader.fragmentShader=f
  };
  return m
}
