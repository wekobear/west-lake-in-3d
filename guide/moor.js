// MOR1 carries 15 evaluated child transforms and the 25 measured cross-sections
// of the mooring line per frame. The original pier, materials and GLB cache stay intact.
import * as T from 'three';

const ids = [194,195,196,197,198,201,202,203,204,205,206,207,208,209,210];
const stations = 25, frames = 216, step = ids.length*16 + stations*12;

let cached;
export async function loadMoor(root) {
  const meshes = root.children.filter(o => o.isMesh && !o.isInstancedMesh);
  const byId = id => meshes.filter(o => +o.userData.original === id);
  const parts = ids.map(id => byId(id).map(o => ({o, base:o.matrix.clone()})));
  const [rope, extra] = byId(199);
  if (!rope || extra || !byId(200).length || parts.some(p => !p.length) ||
      parts.some(p => p.some(({o}) => o.matrixAutoUpdate)))
    throw new Error('白堤系舟部件不完整');

  const original = rope.geometry;
  if (!cached) cached = fetch(new URL('./detail/moor.bin', import.meta.url)).then(response => {
    if (!response.ok) throw new Error('系舟动画读取失败 ' + response.status);
    return response.arrayBuffer();
  }).catch(e => { cached = null; throw e });
  const buffer = await cached;
  const [magic, length, rings, count] = new Uint32Array(buffer, 0, 4);
  const start = 16 + 4*Math.ceil(count/4);
  const xyz = original.getAttribute('position'), norm = original.getAttribute('normal');
  if (magic !== 0x31524f4d || length !== frames || rings !== stations ||
      count !== xyz.count || count !== norm.count ||
      buffer.byteLength !== start + 4*(stations*3 + frames*step))
    throw new Error('系舟动画与模型版本不符');

  const station = new Uint8Array(buffer, 16, count);
  const pivot = new Float32Array(buffer, start, stations*3);
  const data = new Float32Array(buffer, start + pivot.byteLength);
  const local = new Float32Array(count*3), normals = new Float32Array(count*3);
  for (let j=0; j<count; ++j) {
    const t = 3*j, c = 3*station[j];
    local[t] = xyz.getX(j)-pivot[c];
    local[t+1] = xyz.getY(j)-pivot[c+1];
    local[t+2] = xyz.getZ(j)-pivot[c+2];
    if (!(Math.hypot(local[t],local[t+1],local[t+2]) < .025))
      throw new Error('系缆分段与原网格不符');
    normals[t] = norm.getX(j);
    normals[t+1] = norm.getY(j);
    normals[t+2] = norm.getZ(j);
  }
  // Clone just the cable. Keep its exact triangle ordering, split seams and
  // any UV channels. Read the original interleaved, normalized normals once.
  const geometry = original.clone();
  const position = new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  const normal = new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);
  geometry.setAttribute('normal',normal);
  geometry.boundingBox = null;
  const restore=finishBoat(parts);
  let last = -1, disposed = false;

  function setFrame(i, vessel) {
    if (disposed || last === i) return;
    if (!Number.isInteger(i) || i < 0 || i >= frames) throw new RangeError('MOR1 frame');
    if (last < 0) rope.geometry = geometry;
    last = i;
    let off = i*step;
    for (const group of parts) {
      for (const {o} of group) {
        o.matrix.fromArray(data,off);
        o.matrixWorldNeedsUpdate = true;
      }
      off += 16;
    }
    for (let j=0; j<count; ++j) {
      const t = 3*j, r = off+12*station[j];
      const x=local[t], y=local[t+1], z=local[t+2];
      const u=normals[t], v=normals[t+1], w=normals[t+2];
      for (let k=0; k<3; ++k) {
        const q = r + k*3;
        position.array[t+k] = data[q]*x + data[q+1]*y + data[q+2]*z + data[r+9+k];
        normal.array[t+k] = data[q]*u + data[q+1]*v + data[q+2]*w;
      }
    }
    // Feed the animated hull centreline to the water contact shader.
    const hull=parts[ids.indexOf(196)][0].o.matrix.elements;
    vessel.set(hull[12],hull[14],hull[0],hull[2]);
    position.needsUpdate = normal.needsUpdate = true;
    geometry.computeBoundingSphere();
    if (geometry.boundingBox) geometry.computeBoundingBox();
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (rope.geometry === geometry) {
      rope.geometry = original;
      for (const group of parts) for (const {o,base} of group) {
        o.matrix.copy(base);
        o.matrixWorldNeedsUpdate = true;
      }
    }
    restore();geometry.dispose();
  }
  return {setFrame, dispose};
}

// The moving parts share the original hull's object coordinates. +X is along
// the keel, +Y is height above flotation datum, +Z is transverse (Blender -Y).
// Numbers in metres come from R42/boat/fix.py, R44 wetting and R46 sail trim.
// Only the current near-water film uses world coordinates. Old tidemarks,
// timber, canvas and contact wear stay attached as the hull rises and rolls.
const vesselCommon=`
 varying vec3 hullPoint;
 varying vec3 hullWorld;
 uniform float hullPart;
 float deckHash(vec2 p){
   vec3 a=fract(p.xyx*vec3(.13971,.1787,.1337));
   a+=dot(a,a.yzx+21.17);
   return fract((a.x+a.y)*a.z);
 }
 float deckNoise(vec2 p){
   vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   return mix(mix(deckHash(q),deckHash(q+vec2(1.,0.)),f.x),
              mix(deckHash(q+vec2(0.,1.)),deckHash(q+1.),f.x),f.y);
 }
 float fenderShade(vec2 p,vec3 tire){
   float dist=length(p-tire.xy);
   float d=abs(dist-tire.z);
   return (1.-smoothstep(.033,.14,d))*.53+(1.-smoothstep(.06,.25,dist))*.18;
 }
`;
const vesselMasks=`
 vec3 h=hullPoint;
 vec2 grain=vec2(h.x+.34*h.z,h.y+.28*abs(h.z));
 float deckPatch=deckNoise(grain*vec2(2.37,5.8));
 float drips=deckNoise(grain*vec2(23.,4.7));
 float rim=deckNoise(grain*vec2(114.,69.));
 float mark=.142*deckPatch+.071*drips+.031*rim;
 float oldWater=1.-smoothstep(-.079,.022,h.y-mark);
 float film=1.-smoothstep(.001,.058,hullWorld.y-.026*rim);
 float ribDist=min(abs(h.x+1.86),min(abs(h.x+.14),abs(h.x-1.65)));
 float post=1.-smoothstep(.028,.132,ribDist);
 float access=1.;
 float clothFade=0.;
 float bowDark=smoothstep(3.416,3.441,abs(h.x));
 float rubbing=deckNoise(vec2(h.x*10.7,h.y*7.9+abs(h.z)*12.));
 float worn=deckNoise(vec2(h.x*1.82+h.z*2.3,h.y*16.3+h.z*5.5));
 float useWear=smoothstep(.12,.88,.16*drips+.38*rubbing+.46*worn);

`;
const vesselTimber=`
 // Smoothly follow sheer rise at both ends and rotate across the transom.
 float t=h.x/3.42;
 float rise=.29*t*t*t*t;
 float ends=smoothstep(3.415,3.448,abs(h.x));
 float board=h.y-rise*(1.-smoothstep(.46,.57,h.y-rise));
 float rail=step(201.5,hullPart);
 float batten=hullPart==196.?step(.5,h.y)*step(ribDist,.036)*step(.715,abs(h.z)):0.;
 float upright=hullPart==194.?smoothstep(.82,.86,h.y):batten;
 vec2 run=vec2(board+.11*abs(h.z)+.004*drips,h.x+.09*h.z);
 run=mix(run,vec2(h.y+h.x*.01,h.z),ends);
 vec2 fiber=mix(run,vec2(h.x+.42*h.z,h.y),upright);
 // Separate grain scales break up the repeated knot in the source timber.
 vec3 dense=texture2D(map,fiber*vec2(1.41,.307)+vec2(.17,.2)).rgb;
 vec3 light=texture2D(map,fiber*vec2(2.23,.556)+vec2(.61,.387)).rgb;
 vec3 raw=mix(dense,light,.29+.39*deckPatch)*diffuseColor.rgb;
 vec3 colour=mix(raw,vec3(.21,.112,.055),.53)*(.875+.249*deckPatch+.066*drips);
 if(hullPart==201.)colour*=.39;
 if(hullPart==194.||hullPart==202.){
   float wear=.12*deckPatch+.056*post+.08*rail;
   colour=mix(colour,vec3(.57,.46,.337),wear);
   colour*=1.+.21*upright;
   colour=mix(colour,vec3(.56,.495,.414),.162*useWear+.048);
   colour*=.942+.14*rubbing;

 }
 // Geometric shade estimated from measured knees, battens and sling centres.
 float beneath=(1.-smoothstep(.66,.85,abs(h.z)))*(1.-smoothstep(1.94,2.28,abs(h.x+.115)));
 access*=1.-.29*beneath*smoothstep(.19,.58,h.y);
 if(hullPart==196.||hullPart==194.){
   float z=abs(h.z);
   float nearBoard=(1.-smoothstep(.812,.825,z))*smoothstep(.48,.54,h.y)*(1.-smoothstep(.795,.891,h.y));
   access*=1.-.46*post*nearBoard;
   float shade=h.z>0. ? fenderShade(h.xy,vec3(-1.49,.269,.151))+fenderShade(h.xy,vec3(1.263,.195,.192))
                       : fenderShade(h.xy,vec3(-1.614,.218,.178))+fenderShade(h.xy,vec3(1.46,.251,.160));
   access*=1.-min(.76,shade)*smoothstep(.48,.67,z);
 }
 // Dulling of the end planks and chalking of the exposed cap rail.
 if(hullPart==196.)colour*=mix(1.11,.827,bowDark);
 if(hullPart==194.)colour*=mix(1.,.429,bowDark);
 if(hullPart==202.)colour*=.76+.24*useWear;
 colour*=mix(vec3(1.),vec3(.28,.37,.39),oldWater);
 colour*=mix(vec3(1.),vec3(.39,.51,.52),film);
 diffuseColor.rgb=colour;
`;
const vesselCloth=`
 if(hullPart==197.){
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.067,.076,.082),.32+.48*deckPatch);
   diffuseColor.rgb*=1.-.61*oldWater;
 }else{
   float seam=abs(fract((h.x+2.05)/.475+.5)-.5)*.475;
   clothFade=deckPatch*(.37+.63*rim);
   float streaks=(1.-smoothstep(.004,.069,seam))*(.055+.16*drips);
   if(hullPart==204.){
    // The valance is the original indigo fabric. Its sunlit face fades
    // toward blue-grey, while the eave still shades its inside.
    diffuseColor.rgb*=vec3(1.09,1.69,2.21);
   }
   if(hullPart==195.)diffuseColor.rgb*=vec3(1.13,1.32,1.54);
   diffuseColor.rgb*=1.+.16*clothFade-streaks;
 }
`;
const vesselEnd=`
 // The web renderer has no local reflection probe for upper sky and lake.
 // Use a broad sky lobe on wet varnish, not a screen-space specular stripe.
 vec3 worldN=inverseTransformDirection(normal,viewMatrix);
 vec3 eye=normalize(cameraPosition-hullWorld);
 vec3 reflected=reflect(-eye,worldN);
 float sky=smoothstep(-.36,.68,reflected.y);
 float grazing=pow(1.-clamp(dot(eye,worldN),0.,1.),4.);
 vec3 response=vec3(0.);
 if(hullPart==196.||hullPart==194.||hullPart==202.){
   float woodVarnish=mix(.012,.058,max(oldWater,film));
   response=vec3(.72,.85,.94)*(.14+.86*sky)*woodVarnish*(.6+grazing);
   response+=diffuseColor.rgb*vec3(.18,.215,.23)*max(0.,-worldN.y);
   // Raked morning sun on the worn, varnished high points and the pale timber
   // of the upper seat boards. Modulate by actual incident light so that a
   // shadow falling across the gunwale cuts off the bright varnish.
   float incident=dot(reflectedLight.directDiffuse,vec3(.2126,.7152,.0722));
   float sunlit=smoothstep(.003,.1,incident);
   float skyward=smoothstep(-.34,.61,worldN.y);
   float polish=.835+.14*rubbing+.07*rim;
   if(hullPart==194.)response+=vec3(.149,.125,.093)*sunlit*polish*mix(.76,1.31,smoothstep(-.1,.76,worldN.y));
   if(hullPart==196.)response+=vec3(.074,.067,.046)*sunlit*(.15+.85*skyward)*polish;
   if(hullPart==202.)response+=vec3(.113,.101,.077)*sunlit*skyward*polish;
   response*=mix(1.,.12,bowDark);
   if(hullPart==196.)access*=1.-.09*bowDark;

 }
 if(hullPart==197.)response=vec3(.034,.043,.048)*(.13+.87*sky)*(.67+2.*grazing)*(.55+.41*drips+.28*rim);
 if(hullPart==204.){
   float incidence=smoothstep(.004,.049,dot(reflectedLight.directDiffuse,vec3(.2126,.7152,.0722)));
   response+=vec3(.226,.231,.210)*incidence*(.76+.48*clothFade);
 }
 float lip=1.-smoothstep(.015,.132,abs(hullWorld.y));
 outgoingLight=(outgoingLight+response)*access*(1.-.29*lip);
 outgoingLight+=vec3(.031,.047,.049)*lip*sky*(.24+grazing);
`;

function finishBoat(groups){
 const list=[];
 for(const group of groups)for(const {o} of group){
   const part=+o.userData.original;
   if(![194,195,196,197,201,202,203,204].includes(part))continue;
   const prev=o.material,mat=prev.clone();
   // The cached bump texture still uses the old cross-grain UV island.
   // Avoid imposing the previous material’s vertical ridges over the planks.
   if(mat.map)mat.bumpMap=null;
   const wood=[194,196,201,202].includes(part);
   if(wood&&!mat.map){mat.dispose();continue}
   mat.userData.hull=true;
   mat.customProgramCacheKey=()=>wood?'moor54-timber':'moor54-cloth';
   mat.onBeforeCompile=shader=>{
     shader.uniforms.hullPart={value:part};
     shader.vertexShader='varying vec3 hullPoint; varying vec3 hullWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
       #include <project_vertex>
       hullPoint=transformed;hullWorld=(modelMatrix*vec4(transformed,1.)).xyz;
     `);
     shader.fragmentShader=(vesselCommon+shader.fragmentShader)
       .replace('#include <map_fragment>',vesselMasks+(wood?vesselTimber:vesselCloth))
       .replace('#include <roughnessmap_fragment>',`
         #include <roughnessmap_fragment>
         roughnessFactor=mix(.87*roughnessFactor+.12+.1*drips,.279+.103*deckPatch,max(.8*oldWater,film));
       `)
       .replace('#include <opaque_fragment>',vesselEnd+'\n#include <opaque_fragment>');
   };
   list.push({o,prev,mat});o.material=mat;
 }
 return ()=>{for(const {o,prev,mat} of list){if(o.material===mat)o.material=prev;mat.dispose()}};
}
