// Realtime counterpart of the bridge materials. The axis and springing line are
// in metres in the original Blender scene, transformed to Y-up for the guide.
// R55: 压低块间反差、收敛棋盘感；砖缝不均匀变暗；栏/栏座/方柱加老石质感；
// 拱圈藻斑不等强；栏座下偏竖向雨痕、底部潮线、开口背阴与压顶下积垢分带。
import {ShaderChunk,TextureLoader,SRGBColorSpace} from 'three';
import {wallLight} from './ripples.js';
// One sRGB albedo texture, independently baked on both sides in Blender. It holds
// no sky, shadows or reflections. A failed optional load leaves the source material visible.
const colourMaps=new Map();
export const stoneTextures=()=>Array.from(colourMaps.values(),s=>s.image.value);
function surfaceMap(kind,refresh){
 if(!colourMaps.has(kind)){
  const source=kind==='rail'?'rails.webp':kind==='inside'?'soffit.webp':kind==='edge'?'voussoir.webp':'ashlar.webp';
  const slot={image:{value:null},ok:{value:false}};
  colourMaps.set(kind,slot);
  new TextureLoader().load(new URL('./detail/'+source,import.meta.url).href,texture=>{
   texture.colorSpace=SRGBColorSpace;texture.anisotropy=4;
   slot.image.value=texture;slot.ok.value=true;refresh();
  },undefined,()=>{
   console.warn('烘焙纹理不可用，沿用原石材',source);
  });
 }
 return colourMaps.get(kind);
}
export function bridgeStone(material,refresh=()=>{}) {
 const name=material.name;
 // R60: 护桩四件套与临水护梁（背架氧化）的老化与湿干分带。
 // 实测世界标高（水面 y≈0）：护桩盖板 0.567–0.654、轨边 0.236–0.624、
 // 背架 0.113–0.547（水边段 −0.67..0.219），水线在 y≈0，毛吸带上沿 2–7 厘米。
 const pilePart=name.match(/^断桥 · 护桩 · (灯槽盖板|轨边与抱箍|背架氧化|护角)$/);
 const runBacking=name==='断桥 · 水边 · 背架氧化';
 if(pilePart||runBacking){
  const part=pilePart?pilePart[1]:'背架氧化';
  const backing=part==='背架氧化';
  // 材料未有实测，保留原金属度，只调整干湿分布与粗糙度。
  if(backing){material.roughness=.72}
  material.customProgramCacheKey=()=> 'duan-pile-r61-'+part;
  material.onBeforeCompile=shader=>{
   shader.vertexShader='varying float pileHeight;varying vec3 pileFrame;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 pilePosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     pilePosition=instanceMatrix*pilePosition;
    #endif
    vec3 pilePoint=(modelMatrix*pilePosition).xyz-vec3(676.671,0.,-1762.7205);
    pileHeight=pilePoint.y;
    // 桥轴坐标：x′ 沿桥轴（梁向），z′ 横桥。仅用于程序噪声取样。
    pileFrame=vec3(dot(pilePoint.xz,vec2(0.597587783,-0.801803493)),
      dot(pilePoint.xz,vec2(-0.801803493,-0.597587783)),pilePoint.y);
   `);
   shader.fragmentShader=('varying float pileHeight;varying vec3 pileFrame;\n'+
    `float pileHash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.11369,.13787,.09371));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
     }
     float pileGrain(vec2 p){
      vec2 i=floor(p),u=fract(p);
      u=u*u*(3.-2.*u);
      return mix(mix(pileHash(i),pileHash(i+vec2(1.,0.)),u.x),
       mix(pileHash(i+vec2(0.,1.)),pileHash(i+1.),u.x),u.y);
     }
     float chalkP(vec2 p){
      return .56*pileGrain(p)+.27*pileGrain(p*2.53+11.4)+.17*pileGrain(p*6.87);
     }
    `)+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 stone=diffuseColor.rgb;
    {
     vec2 along=pileFrame.xy+vec2(.19,.91)*pileFrame.z;
     // 顺梁方向的斑驳、截面变化、段间差异；各桩位偏移由 along 决定
     float fibre=chalkP(vec2(along.x*2.1,along.y*5.7));
     float fine=chalkP(vec2(along.x*7.3,along.y*15.2)+4.7);
     float seg=chalkP(vec2(along.x*.85,along.y*3.1)+9.1);
     // 湿干交界的近似范围随局部色斑变化
     float rise=.02+.05*(.5*fibre+.5*seg);
     float wet=1.-smoothstep(rise,rise+.09,pileHeight+.02*(fine-.5));
     float sub=1.-smoothstep(-.025,.012,pileHeight);
     ${backing?`
     // 干湿区与细小磨损，保留原背架基色
     vec3 dryTone=stone*vec3(1.08,1.18,1.12);
     vec3 darkTone=stone*vec3(.59,.69,.71);
     stone=mix(darkTone,dryTone,.3+.7*fibre);
     stone*=.76+.5*seg;
     stone*=.92+.16*(fine-.5);
     float chip=smoothstep(.63,.88,fine)*step(.34,seg);
     stone=mix(stone,vec3(.19,.152,.117),chip*.5);
     stone=mix(stone,stone*vec3(.4,.52,.46)+vec3(.004,.008,.005),min(1.,wet*.7+sub));
     stone*=1.-.36*(1.-smoothstep(rise-.012,rise+.05,pileHeight));
     diffuseColor.rgb=stone;
     `:part==='护角'?`
     // 包角铁件：近黑基底、锈斑、擦亮磨损与水线沉积
     float rust=smoothstep(.5,.78,chalkP(vec2(along.x*3.4,along.y*4.7)+2.2));
     float scuff=chalkP(vec2(along.x*21.,along.y*6.5)+7.7);
     stone=mix(stone,vec3(.121,.055,.028),rust*.6);
     stone=mix(stone,vec3(.072,.076,.08),smoothstep(.6,.86,scuff)*.62);
     stone*=.85+.3*seg;
     stone*=1.-.5*wet;
     stone*=mix(vec3(1.),vec3(.68,.83,.66),wet*.5);
     diffuseColor.rgb=stone;
     `:`
     // 盖板与轨边：保留上带积污但边界随噪声错动；大面块状陈渍+竖向滴痕；水线浸润
     float r1=.05*(fibre-.5)+.04*(seg-.5);
     float blotch=chalkP(vec2(along.x*1.35,along.y*1.8)+5.2);
     float upper=smoothstep(.36+r1,.6+r1,pileHeight);
     stone*=1.-.2*upper;
     stone*=.88+.24*blotch;
     stone=mix(stone,vec3(.196,.183,.158),.3*smoothstep(.45,.78,blotch));
     float drip=pow(chalkP(vec2(along.x*5.4+2.*fibre,along.y*.3+3.9)),1.8);
     stone*=1.-.2*drip*(.4+.6*blotch)*(1.-smoothstep(.1,.62,pileHeight));
     ${part==='轨边与抱箍'?`
     float facePatina=chalkP(vec2(pileFrame.x*7.2,pileHeight*3.8)+fibre*1.8);
     float faceBand=1.-smoothstep(.509,.523,pileHeight);
     stone*=mix(vec3(1.),vec3(.69,.71,.67)*(.77+.46*facePatina),faceBand);
     `:''}
     stone*=1.-.42*wet;
     stone=mix(stone,stone*vec3(.55,.66,.6),min(1.,wet*.5+sub*.8));
     diffuseColor.rgb=stone;
     `}
    }
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    ${backing?`
    {
     vec2 along=pileFrame.xy+vec2(.19,.91)*pileFrame.z;
     float fibre=chalkP(vec2(along.x*2.1,along.y*5.7));
     float fine=chalkP(vec2(along.x*7.3,along.y*15.2)+4.7);
     float seg=chalkP(vec2(along.x*.85,along.y*3.1)+9.1);
     float rise=.02+.05*(.5*fibre+.5*seg);
     float wet=1.-smoothstep(rise,rise+.09,pileHeight+.02*(fine-.5));
     float chip=smoothstep(.63,.88,fine)*step(.34,seg);
     roughnessFactor=mix(roughnessFactor,.4,min(1.,wet*1.2));
     roughnessFactor=mix(roughnessFactor,.84,chip*.5);
     roughnessFactor=mix(roughnessFactor,.66,.3*fibre);
    }
    `:part==='护角'?`
    {
     vec2 along=pileFrame.xy+vec2(.19,.91)*pileFrame.z;
     float rust=smoothstep(.5,.78,chalkP(vec2(along.x*3.4,along.y*4.7)+2.2));
     float rise=.015+.03*(chalkP(vec2(along.x*5.,along.y*8.)+3.3)-.5);
     float wet=1.-smoothstep(rise,rise+.08,pileHeight);
     roughnessFactor=mix(roughnessFactor,.62,rust*.7);
     roughnessFactor=mix(roughnessFactor,.44,min(1.,wet*1.3));
    }
    `:`
    {
     vec2 along=pileFrame.xy+vec2(.19,.91)*pileFrame.z;
     float fibre=chalkP(vec2(along.x*2.1,along.y*5.7));
     float seg=chalkP(vec2(along.x*.85,along.y*3.1)+9.1);
     float rise=.02+.05*(.5*fibre+.5*seg);
     float wet=1.-smoothstep(rise,rise+.09,pileHeight);
     float upper=smoothstep(.36+.05*(fibre-.5)+.04*(seg-.5),.6+.05*(fibre-.5)+.04*(seg-.5),pileHeight);
     roughnessFactor=mix(roughnessFactor,.74,upper*.55);
     roughnessFactor=mix(roughnessFactor,.34,min(1.,wet*1.25));
    }
    `}
   `).replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
     ${part==='轨边与抱箍'?`
      // True normal in the bridge's orthogonal frame, independent of the shading normal.
      vec3 trueFacet=cross(dFdx(pileFrame),dFdy(pileFrame));
      vec3 rimNormal=abs(trueFacet)/max(length(trueFacet),1.e-10);
      float seam=step(.60,rimNormal.y)*(1.-step(.82,rimNormal.y))*(1.-step(.13,rimNormal.z))*(1.-smoothstep(.509,.523,pileHeight));
      roughnessFactor=max(roughnessFactor,.72*seam);
      metalnessFactor=mix(metalnessFactor,.12,seam);
     `:''}
   `);
  };
  return;
 }
 const channel=/^断桥 · 水边 · (轨边与抱箍|灯槽盖板)$/.test(name);
 const pointing=name==='断桥 · 补砌石灰砂浆';
 const kind=channel?'track':/浅灰里衬/.test(name)?'inside':/拱券灰石|duan_ring_stone/.test(name)?'edge':/wall duan_stone_/.test(name)?'wall':/^断桥.*(?:补砌石灰砂浆|侧带压实灰浆|灰缝实衬)$/.test(name)?'joint':/条石 · 方柱风化|条石 · 灰白栏座|条石 · 青石老面|duan_stone_grey|cap duan_coping/.test(name)?'trim':null;
 if(!kind)return;
 const rail=['青石老面','方柱风化','灰白栏座'].findIndex(key=>name.endsWith('条石 · '+key));
 const colour=rail>=0?surfaceMap('rail',refresh):(kind==='wall'||kind==='edge'||kind==='inside')?surfaceMap(kind,refresh):null;
 material.customProgramCacheKey=()=> 'duan-stone-'+kind+'-'+rail+'-'+Number(pointing);
 material.onBeforeCompile=shader=>{
  if(colour){
   shader.uniforms.ashlarMap=colour.image;
   shader.uniforms.useAshlar=colour.ok;
   shader.fragmentShader='uniform sampler2D ashlarMap;uniform bool useAshlar;\n'+shader.fragmentShader;
  }
  if(kind==='inside'){
   // For the curved soffit only, integrate the diffuse solar halo through the near opening.
   // The 25% unscattered part still uses the actual directional shadow map. The
   // mapping and the 1.15 degree standard deviation come from the packed morning environment.
   const directional=ShaderChunk.lights_fragment_begin;
   const soft=directional.replace(/directLight\.color \*= ([^;]*getShadow\( directionalShadowMap[^;]*);/, (_,value)=>
     `directLight.color *= (directLight.visible && receiveShadow && UNROLLED_LOOP_INDEX==0)
       ? lakePenumbra(stoneWorld, (${value})) : (${value});`);
   if(soft!==directional)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',soft);

   // Sky visibility is greatest at either portal. A short dark tunnel mainly
   // receives cool reflected light. Keep this separate from the moving solar flux.
   shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
     #include <lights_fragment_end>
     float portal=smoothstep(2.65,4.42,abs(stoneWorld.y));
     reflectedLight.indirectDiffuse*=mix(vec3(.252,.395,.789),vec3(.57,.64,.79),portal);
     reflectedLight.indirectSpecular*=mix(.25,.52,portal);
     float mouth=abs(stoneWorld.y);
     float skyAccess=1.-.32*(1.-smoothstep(.12,1.56,mouth));
     reflectedLight.indirectDiffuse*=skyAccess;
     reflectedLight.indirectSpecular*=skyAccess;
   `);
   shader.uniforms.sunAtlas=wallLight.atlas;
   shader.uniforms.sunFrame=wallLight.phase;
  }
  shader.vertexShader='varying vec2 railUV;varying vec3 stoneWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   vec4 stoneVertex=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    stoneVertex=instanceMatrix*stoneVertex;
   #endif
   vec3 stonePoint=(modelMatrix*stoneVertex).xyz-vec3(676.671,0.,-1762.7205);
   stoneWorld=vec3(dot(stonePoint.xz,vec2(0.597587783,-0.801803493)),
     dot(stonePoint.xz,vec2(-0.801803493,-0.597587783)),stonePoint.y);
   ${rail>=0?`
    // Same rail-space linear interpolation as the flattened UV bake.
    float x=stoneWorld.x;
    float u=abs(x)/57.;
    float h=stoneWorld.z-(3.63-3.04*u*u*(3.-2.*u));
    float chart=${rail*4}.+2.*step(0.,stoneWorld.y)+step(4.166,abs(stoneWorld.y));
    railUV=vec2(.5+.5*asinh(x/3.)/asinh(26./3.),(chart+.105+1.08*h)/12.);
   `:''}
  `);
  shader.fragmentShader=`
   varying vec2 railUV;
   varying vec3 stoneWorld;
   ${kind==='inside'?'uniform sampler2D sunAtlas; uniform float sunFrame;':''}
   float lakePenumbra(vec3 surface, float visibility){
    float path=max(0.,(surface.y+4.346)/.63508);
    vec2 sun=vec2(.76569,.10193);
    vec2 atMouth=vec2(surface.x,surface.z+.35)+sun*path;
    float r=length(atMouth);
    float stretch=dot(sun,atMouth/max(.001,r))/.63508;
    float sigma=max(.002,.02007*path*sqrt(1.+stretch*stretch));
    float clear=3.05-r;
    float weight=(1.-smoothstep(1.9,2.45,abs(clear)/sigma))*smoothstep(.12,.56,-surface.x);
    return mix(visibility,smoothstep(-1.87*sigma,1.87*sigma,clear),.75*weight);
   }
   float lakeHash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.11369,.13787,.09371));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
   }
   float lakeGrain(vec2 p){
    vec2 i=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(lakeHash(i),lakeHash(i+vec2(1.,0.)),u.x),
     mix(lakeHash(i+vec2(0.,1.)),lakeHash(i+1.),u.x),u.y);
   }
   float chalk(vec2 p){
    return .56*lakeGrain(p)+.27*lakeGrain(p*2.53+11.4)+.17*lakeGrain(p*6.87);
   }
  `+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 q=stoneWorld;
    float radius=length(q.xz+vec2(0.,.35));
    vec2 p=${kind==='inside'?'vec2(q.y,3.05*atan(q.z+.35,q.x))':'q.xz+q.y*vec2(.32,.028)'};
    float grit=chalk(3.15*p+vec2(.07,-.83));
    float flakes=chalk(p*13.77);
    float run=chalk(p*vec2(5.81,1.12)+.24*grit+.062*flakes);
    float drips=smoothstep(.54,.78,mix(run,flakes,.24));
    vec3 stone=diffuseColor.rgb;
    float waterMark=0.;
    ${kind==='wall'?`
    float mottle=chalk(p*.71+vec2(4.2,1.7));
    float med=chalk(p*2.9+vec2(7.7,.4));
    // 块间亮度软压缩：向 .60 收敛，保留排序，压掉棋盘感
    float lum=dot(stone,vec3(.2126,.7152,.0722));
    float cl=.60+(lum-.60)/(1.+1.35*abs(lum-.60));
    stone*=cl/max(lum,1e-4);
    // 色差收敛：轻度去饱和并染回赭灰基调
    stone=mix(vec3(dot(stone,vec3(.2126,.7152,.0722))),stone,.72);
    stone*=vec3(1.035,1.,.955);
    // 非均匀细粒磨损（块内变化为主，块间残余微差）
    stone*=.88+.20*mottle+.10*(med-.5)+.07*(flakes-.5);
    stone*=.965+.07*grit;
    // 栏座/压顶下偏竖向雨痕，沿高度拉长、强度随位置疏密
    float underCap=(1.-smoothstep(3.30,3.58,q.z));
    float streakA=pow(chalk(vec2(p.x*7.3+2.*mottle,q.z*.52+3.7)),1.6);
    float streakB=pow(chalk(vec2(p.x*4.9+11.,q.z*.34+8.3)),2.2);
    stone*=1.-.30*(streakA*.5+streakB)*underCap*(.35+.65*mottle);
    // 压顶沿下积垢线与开口背阴（近拱腹两侧更暗）
    stone*=1.-.16*smoothstep(3.40,3.54,q.z)*(.5+.5*med);
    stone*=1.-.14*(1.-smoothstep(2.2,2.9,abs(q.x)))*smoothstep(-.4,2.2,q.z)*(.4+.6*mottle);
    // 底部潮线：暗带顶界随噪声起伏
    float level=q.z+.10*(mottle-.5)+.05*(flakes-.5);
    stone*=1.-.30*(1.-smoothstep(.16,.62,level))*(.55+.45*med);
    waterMark=1.-smoothstep(.18,.58,level);
    stone*=.484;
    if(useAshlar){
     // Match the surface bake exactly. Never wrap colour from one side to the other.
     float tile=clamp((q.z+.25)/8.,.008,.491)+.5*step(0.,q.y);
     vec2 uv=vec2(.5+q.x/32.,.234375+.75*tile);
     vec2 farUV=vec2(.5+q.x/128.,.015625+.1875*tile);
     float inner=1.-smoothstep(12.5,15.93,abs(q.x));
     vec3 baseStone=mix(texture2D(ashlarMap,farUV,.12).rgb,texture2D(ashlarMap,uv,.45).rgb,inner);
     float coverage=smoothstep(4.276,4.30,abs(q.y))*smoothstep(-.22,-.02,q.z)*(1.-smoothstep(3.63,3.74,q.z));
     vec3 micro=clamp(stone/vec3(.153,.144,.127),vec3(.56),vec3(1.5));
     stone=mix(stone,min(baseStone,vec3(.215))*1.58+vec3(.035,.035,.034)*mix(vec3(1.),micro,.106),coverage);
     waterMark*=1.-coverage;
    }
    `:kind==='edge'?`
    float r=radius+.35*(grit-.5);
    float edge=smoothstep(3.045,3.29,r)*(1.-smoothstep(3.42,3.61,r));
    float base=.72*grit+.19*flakes+.09*run;
    float pat=chalk(p*.55+vec2(6.5,2.2));
    float patW=.30+.70*smoothstep(.30,.72,pat);
    float algae=drips*patW*(.55+.8*flakes);
    float mottle=chalk(p*.9+vec2(1.9,5.3));
    stone=mix(stone,vec3(.155,.135,.103),.40);
    stone*=mix(vec3(.35,.4,.345),vec3(1.02),edge);
    stone*=mix(.62,1.38,smoothstep(.305,.721,base));
    stone*=1.-.34*min(algae,1.);
    stone*=.92+.16*mottle+.05*(flakes-.5);
    // Polar UVs of the two stone faces. The inner barrel retains its own shader.
    if(useAshlar){
     float arc=atan(max(0.,q.z+.35),q.x)/3.14159265;
     vec2 uv=vec2(arc,(radius-3.015)/1.24+.5*step(0.,q.y));
     float face=smoothstep(4.324,4.366,abs(q.y))*smoothstep(3.047,3.071,radius);
     vec3 granite=texture2D(ashlarMap,uv,.45).rgb;
     stone=mix(stone,granite*1.56+vec3(.022,.021,.019),face);
    }
    `:kind==='trim'?`
    vec2 tp=vec2(q.x+q.y*.31,q.z);
    float mote=chalk(tp*.66+vec2(3.1,7.4));
    float wear=chalk(tp*2.6+vec2(9.2,1.1));
    // 青石老面：偏青灰的不均匀包浆与磨损细粒
    stone=mix(stone,vec3(.302,.312,.296),.24+.20*mote);
    stone*=.90+.16*mote+.09*(wear-.5)+.05*(flakes-.5);
    // 偏竖向弱条痕与近水微暗
    float ts=pow(chalk(vec2(tp.x*6.4+5.7,tp.y*.30+2.9)),2.);
    stone*=1.-.13*ts;
    stone*=1.-.10*(1.-smoothstep(.35,1.1,q.z))*(.5+.5*mote);
    ${rail>=0?`
    if(useAshlar){
      float toward=abs(dot(normalize(cross(dFdx(q),dFdy(q))),vec3(0.,1.,0.)));
      float face=smoothstep(.73,.94,toward);
      vec3 granite=texture2D(ashlarMap,railUV,.06).rgb;
      stone=mix(stone,granite*${[2.29,2.51,1.96][rail]},face);
    }
    `:''}
    `:kind==='joint'?`
    float jgrain=chalk(p*10.5+vec2(2.6,4.4));
    float jrun=chalk(p*vec2(6.2,.9)+3.3);
    // Recessed bed and the surviving narrow lime pointing on the arch face.
    float lime=smoothstep(4.312,4.333,abs(q.y));
    stone=mix(vec3(.016,.015,.013),vec3(.100,.084,.070),smoothstep(.30,.71,.4*jgrain+.6*jrun));
    stone=mix(stone,mix(vec3(.091,.079,.061),vec3(.409,.345,.241),jgrain),lime);
    stone*=.72+.20*jgrain+.10*(jrun-.5);
    // Mortar only. Match the scale of the residual lime in the Cycles shader.
    float deposit=chalk(1.48*p+vec2(4.1,1.8));
    float mineral=smoothstep(.31,.71,.71*deposit+.29*jgrain);
    if(${pointing?'true':'false'}){
     float endWall=(1.-smoothstep(4.8,10.3,abs(q.x)))*(1.-smoothstep(1.84,2.83,q.z));
     float patchLime=chalk(q.xz*.75+vec2(1.61,-.024));
     float uptake=mix(.08,1.,smoothstep(.20,.95,q.z-.35*patchLime));
     float residual=mix(.23,1.,smoothstep(.385,.625,patchLime));
     float oldLime=1.-smoothstep(4.312,4.333,abs(q.y));
     stone*=mix(vec3(1.),vec3(1.,.957,.842)*2.61,endWall*uptake*residual*oldLime);
    }else{
     stone*=mix(vec3(1.),vec3(2.24,2.19,2.12),mineral*(1.-lime));
    }
    `:kind==='track'?`
    float patina=mix(.31,.87,smoothstep(.327,.675,chalk(q.xz*.75+vec2(1.61,-.024))));
    stone*=mix(vec3(1.),vec3(1.,.945,.82)*0.31,patina);
    `:`
    stone=mix(stone,vec3(.57,.507,.412),.61)*mix(.82,1.18,grit);
    float pat=chalk(p*.6+vec2(3.9,8.8));
    stone*=1.-.38*min(drips*(.30+.70*smoothstep(.30,.72,pat))*(.5+.7*flakes),1.);
    stone*=1.-.62*(1.-smoothstep(.019,.055,abs(q.z-.779+.018*(flakes-.5))));
    stone*=mix(.94,.55,smoothstep(3.95,4.36,abs(q.y)));
    if(useAshlar){
     // Cycles base colour expressed in axial metres and angular position.
     // The survey axis points across the tunnel. No lighting is baked here.
     vec2 arcUV=clamp(vec2(q.y/8.8+.5,atan(max(0.,q.z+.35),-q.x)/3.14159265),.001,.999);
     vec3 alb=texture2D(ashlarMap,arcUV,.16).rgb;
     stone=alb*vec3(1.81,1.755,1.431);
    }
    `}
    ${kind==='wall'||channel?'':(kind==='inside'?'if(!useAshlar)':'')+'waterMark=1.-smoothstep(.04,.458,q.z-.19*(grit-.5)-.094*(flakes-.5));'}
    diffuseColor.rgb=stone*mix(vec3(1.),vec3(.155,.226,.184),waterMark);
   `).replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     ${kind==='inside'?`
     if(sunFrame>=0.){
      vec2 tile=vec2(mod(sunFrame,16.),floor(sunFrame/16.));
      float arc=3.05*atan(q.z+.35,-q.x);
      vec2 coord=clamp(vec2(q.y/8.8+.5,arc/4.8),vec2(.005,.008),vec2(.995,.992));
      float encoded=texture2D(sunAtlas,(tile+coord)/vec2(16.,18.)).r;
      float weight=smoothstep(.02,.54,-q.x)*smoothstep(.014,.18,q.z);
      totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.906,.736)*(.5*2.42*encoded*encoded*weight);
     }
     `:''}
   `).replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     ${channel?'roughnessFactor=min(1.,roughnessFactor+patina*0.186);':kind==='wall'?'roughnessFactor=mix(roughnessFactor,.39,waterMark*.89);':kind==='joint'?'roughnessFactor=mix(roughnessFactor,.9,.5);':kind==='trim'?'roughnessFactor=mix(roughnessFactor,.76,.26*mote+.15*wear);':''}
   `);
 };
}

// Broad environment lobes for surfaces without a live cube map. World units
// keep worn patches anchored while the viewer pans along the causeway.
import {season} from './sky.js';
export function shorelineFinish(mat){
 const iron=mat.name==='坐凳 · 铸铁旧漆';
 const stone=/白堤 · 行迹灰石|沿湖 · 石板/.test(mat.name);
 const bark=/枝皮|外露根皮|鳞裂桃干/.test(mat.name);
 const tower=mat.name==='三潭 · 浸水基石';
 if(!iron&&!stone&&!bark&&!tower)return;
 const bind=mat.onBeforeCompile,base=mat.customProgramCacheKey();
 const kind=iron?'iron':bark?'bark':stone?'paving':'waterline';
 mat.customProgramCacheKey=()=>base+'-shore-'+kind;
 if(iron){mat.metalness=.55;mat.roughness=.426}
 if(stone){mat.roughness=.49;mat.bumpScale=.0022}
 if(bark){mat.roughness=.81;mat.bumpScale=.0014}
 mat.onBeforeCompile=function(s,r){
  bind.call(this,s,r);
  s.uniforms.skyWeights=season;
  s.vertexShader='varying vec3 bankPos;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 bankVertex=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     bankVertex=instanceMatrix*bankVertex;
    #endif
    bankPos=(modelMatrix*bankVertex).xyz;
  `);
  s.fragmentShader='varying vec3 bankPos; uniform vec3 skyWeights;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 Nbank=inverseTransformDirection(normal,viewMatrix);
    vec3 Vbank=normalize(cameraPosition-bankPos);
    vec3 Rbank=reflect(-Vbank,Nbank);
    float rimBank=1.-clamp(dot(Nbank,Vbank),0.,1.);
    vec3 bankSky=mat3(vec3(.834,.868,.858),vec3(.64,.81,.978),vec3(1.,.605,.302))*skyWeights;
    ${iron?`
      float side=smoothstep(-.44,.84,dot(Rbank,normalize(vec3(.34,.65,-.66))));
      float floorShade=smoothstep(.58,.75,bankPos.y);
      outgoingLight+=bankSky*(.006+.053*side*side+.061*pow(rimBank,3.))*(.35+.65*floorShade);
    `:bark?`
      float stripe=sin(dot(bankPos.xz,vec2(41.,29.))+sin(bankPos.y*4.9));
      float broad=smoothstep(-.53,.89,dot(Nbank,vec3(.63,.55,-.53)));
      outgoingLight*=vec3(.78,.83,.875)*(.966+.051*stripe);
      outgoingLight+=vec3(.029,.022,.016)*(.28+.72*broad);
    `:stone?`
      vec2 uvBank=bankPos.xz;
      float mottling=sin(uvBank.x*4.3+sin(uvBank.y*5.))+sin(uvBank.y*2.35+uvBank.x*.76);
      float damp=smoothstep(-1.7,.93,mottling+2.2*diffuseColor.r);
      float glancing=.018+.18*pow(rimBank,3.);
      float openSky=smoothstep(.15,.35,Nbank.y)*smoothstep(-.41,.37,Rbank.y);
      float visible=clamp(8.*reflectedLight.indirectDiffuse.g,.08,1.);
      outgoingLight*=1.-.16*damp;
      outgoingLight+=bankSky*glancing*(.23+.77*damp)*openSky*visible;
    `:`
      float wet=1.-smoothstep(.02,.16,bankPos.y+.014*sin(bankPos.z*53.));
      outgoingLight=outgoingLight*(1.-.43*wet)+bankSky*wet*.053*rimBank;
    `}
    #include <opaque_fragment>
  `);
 };
}
