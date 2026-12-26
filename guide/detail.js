import {prewarm} from './prewarm.js';
import {workBudget,decoder,retire} from './stream.js';
import {chainStrips,unpackStrips} from './batch.js';
import {InspectPart} from './pick.js';
import {dawnAir,duskGround} from './air.js';
import {LakeTime,waveRegion} from './ripples.js';
import {bridgeStone,shorelineFinish} from './stone.js';
import {Hall,hallData,dressTerrace} from './hall.js';
import {closeups} from './focus.js';
import {skylight,solarDirection} from './sky.js';
import {grove,canopyPatch,setCanopySun} from './grove.js';
import {forest} from './stands.js';
import * as T from 'three';
import {LakeReflection} from './water.js';
import {BridgeFollow,lookHint,fieldAspect} from './lens.js';
const $=id=>document.getElementById(id);
const order={
 duan:[['home','断桥全貌'],['258','贴水看拱'],['390','白堤柳影'],['455','白堤系舟'],['100','北岸远望'],['A5','桥铭近景'],['A2','侧岸'],['A3','反看桥头'],['A4','桥北回望'],['B2','堤岸'],['B3','桃柳'],['B4','船篷'],['B5','白堤长椅'],['B6','临水石岸']],
 ping:[['home','御书楼'],['G1','室内月门'],['G2','临湖窗前'],['C6','后院石桥'],['G3','门厅回望'],['G4','侧窗木作'],['560','湖上望楼'],['C2','西南侧'],['C3','东南侧'],['C4','俯瞰水院'],['C5','露台'],['C7','北侧鸟瞰'],['C8','西侧廊下'],['C9','东侧水岸']],
 san:[['home','三潭印月'],['760','石塔近景'],['948','三塔同框'],['D3','逆光塔身'],['D2','水线细部'],['D4','从南回看']],
 su:[['home','映波桥'],['1100','桥拱倒影'],['E3','桥面漫步'],['E7','狻猊石栏'],['E2','东岸'],['E4','俯瞰桥堤'],['E5','北堍铺地'],['E6','南堍铺地']],
 lei:[['home','雷峰塔'],['F7','南阶仰望'],['F8','台基近观'],['1330','湖面夕照'],['F2','正面入塔'],['F3','东面飞檐'],['F4','俯看塔刹'],['F5','林上望塔'],['F6','湖湾眺望']]
};
const layers={duan:['bridge'],ping:['hall'],su:['arch'],san:['pools'],lei:['tower'],boat:['boat','03']};
// Gallery cards sort by this list first: landmark meshes (pagoda bellies, eaves,
// bridge arches, hall interior, moored boat…). Ids reference detail/models.json
// items; unknown ids simply fall through to the original order.
const featured=[
 293,298,301,296,295,294,299,302,292,297,300,373,
 334,331,332,333,325,324,328,329,326,323,322,321,352,366,355,
 341,340,54,53,47,55,62,56,61,336,337,338,335,339,346,347,348,344,343,345,342,
 127,140,121,122,393,390,394,129,409,412,410,411,416,413,414,415,132,427,428,130,133,120,126,118,116,111,108,109,110,
 196,195,194,197,202,204,206,208,201,198,209,210,203,205,207,199,200,
 80,79,74,105,104,88,76,77,83,86
];
const front=[293,331,194,82,338,140,54,145,334,121,227,295,341,427,196,328];
const featuredRank=new Map([...new Set([...front,...featured])].map((id,i)=>[id,i]));
const axis=new T.Vector3(),M=new T.Matrix4(),C=new T.Vector3();
const mobile=()=>matchMedia('(max-width: 960px)').matches;
// G4 side-window rig: lateral slide in world metres along the horizontal
// screen-right axis. Positive moves the rig right, so the full-height column
// that the recorded locator frames dead centre leaves the middle of the shot.
const G4_SIDE=-0.55;
const fetchOne=async(url,kind,signal)=>{let r=await fetch('./detail/'+url,{signal});if(!r.ok)throw Error('读取失败 '+url);return r[kind]()};
function nearCamera(id){return id==='390'||id==='455'||id.startsWith('B')}
// GPU buffers reference the original GLB channels, keeping the same seams, indices and material groups.
async function unpack(ab,banks,step,decoded){
 const b=ab&&new DataView(ab);
 if(!decoded&&(b.getUint32(0,true)!==0x46546c67||b.getUint32(8,true)!==ab.byteLength))throw Error('GLB header');
 const n=b?.getUint32(12,true),desc=decoded?.doc||JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,n)));
 const read=(id)=>{let a=desc.accessors[id],v=desc.bufferViews[a.bufferView],k=({VEC3:3,VEC2:2,SCALAR:1})[a.type];
  let A=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5120:Int8Array})[a.componentType];
  let stride=v.byteStride/A.BYTES_PER_ELEMENT||k;
  let x=new A(ab,n+28+(v.byteOffset||0)+(a.byteOffset||0),stride*a.count);
  return stride===k?new T.BufferAttribute(x,k,!!a.normalized):new T.InterleavedBufferAttribute(new T.InterleavedBuffer(x,stride),k,0,!!a.normalized)
 };
 const out=new Map();
 for(const node of desc.nodes){
  const shapes=[];
  for(const [i,pr] of desc.meshes[node.mesh].primitives.entries()){
   await step();
   const strips=decoded?.chains[node.extras.sourceId]?.[i];
   const material=banks.material(desc.materials[pr.material],desc,node.extras.sourceId);
   if(strips){
    for(const part of await unpackStrips(strips,step))shapes.push([part,material]);
    continue
   }
   let geo=new T.BufferGeometry();geo.setAttribute('position',read(pr.attributes.POSITION));
   geo.setAttribute('normal',read(pr.attributes.NORMAL));geo.setIndex(read(pr.indices));
   if(pr.attributes.TEXCOORD_0!==undefined)geo.setAttribute('uv',read(pr.attributes.TEXCOORD_0));
   // glTF POSITION extrema include the complete mesh. Use this conservative
   // sphere instead of walking multi-million vertex pages twice on the UI thread.
   const bounds=desc.accessors[pr.attributes.POSITION];
   if(bounds.min&&bounds.max){
    geo.boundingBox=new T.Box3(new T.Vector3(...bounds.min),new T.Vector3(...bounds.max));
    geo.boundingSphere=geo.boundingBox.getBoundingSphere(new T.Sphere());
   }else geo.computeBoundingSphere();
   shapes.push([geo,material])
  }
  out.set(node.extras.sourceId,shapes)
 }
 return out
}
// The local geometry has a 1:1 model matrix. Express board grain in the actual
// longitudinal frame of the slats. The imported photograph runs along its V axis.
function seatWood(mat,id){
 const row=id-224;
 mat.color.setRGB(1,1,1);
 mat.bumpScale=.00046;
 mat.roughness=[.59,.63,.61][row];mat.metalness=0.;
 mat.customProgramCacheKey=()=> 'baidi-board-62-'+id;
 mat.onBeforeCompile=shader=>{
  shader.uniforms.slatSeed={value:[.063,.437,.753][row]};
  shader.vertexShader='uniform float slatSeed;varying vec3 slat;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vec3 p62=position-vec3(538.61,1.,-1564.78);
   float len62=dot(p62.xz,vec2(.59371192,-.80467767));
   float dep62=dot(p62.xz,vec2(.80467767,.59371192));
   float high62=step(.062,p62.y);
   float cross62=mix(dep62+.33*p62.y,p62.y*.96-.28*dep62,high62);
   float num62=mix(floor((dep62+.1345)/.092),floor((p62.y-.296*dep62-.1053)/.1066)+5.,high62);
   // Each plank takes a different strip and starts at a different point.
   vec2 grain62=vec2(cross62/.61+slatSeed+num62*.317,len62*.35+num62*.223+slatSeed);
   #ifdef USE_MAP
    vMapUv=grain62;
   #endif
   #ifdef USE_BUMPMAP
    vBumpMapUv=grain62;
   #endif
   slat=vec3(num62,len62,high62);
  `);
  shader.fragmentShader='varying vec3 slat;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    // An old translucent finish mutes the source's darker pores.
    float woodGrain=clamp(log2(max(.002,diffuseColor.r)/.048),-2.,2.);
    float sideTint=sin(slat.x*2.61+.26);
    float fibre=sin(slat.y*6.1+slat.x*1.91+woodGrain*.48);
    float endgrain=smoothstep(.873,.939,abs(slat.y));
    float wear=(1.-slat.z)*(1.-smoothstep(.25,.89,abs(slat.y)));
    vec3 finish=mix(vec3(.178,.099,.053),vec3(.227,.152,.094),slat.z);
    finish*=1.+.139*woodGrain+.138*sideTint-.19*endgrain+.116*wear+.057*fibre;
    finish+=vec3(.002,.005,.007)*woodGrain;
    diffuseColor.rgb=finish*vec3(1.06,.94,.88);
  `).replace('#include <opaque_fragment>',`
    vec3 Vboard=normalize(vViewPosition);
    float gloss=1.-abs(dot(normal,Vboard));
    outgoingLight+=vec3(.052,.043,.033)*(.37+.28*sideTint+.35*wear)*(.23+gloss);
    #include <opaque_fragment>
  `);
 };
}
function seatContact(mat,bank){
 if(!bank.stepSky){
  const sky=bank.stepSky={value:null,loaded:false};
  sky.value=new T.TextureLoader().load('./detail/bench-sky.png',()=>{
   sky.loaded=true;if(bank.g.view)bank.g.view.dirty=true
  },undefined,()=>console.warn('白堤石面改用实时阴影'));
  sky.value.flipY=false;sky.value.anisotropy=4;
 }
 const sky=bank.stepSky;
 mat.customProgramCacheKey=()=> 'baidi-seat-visibility-62';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.benchSky={value:sky.value};
  shader.uniforms.benchOn={get value(){return !!(sky.loaded&&bank.active?.plan.has(227)&&bank.key!=='item')}};
  shader.vertexShader='varying vec2 landing;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 v62=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     v62=instanceMatrix*v62;
    #endif
    vec3 p62=(modelMatrix*v62).xyz;
    landing=(vec2(p62.x,-p62.z)-vec2(537.38,1563.44))/2.72;
  `);
  shader.fragmentShader='uniform sampler2D benchSky;uniform bool benchOn;varying vec2 landing;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
   #include <aomap_fragment>
   if(benchOn){
    float visibility=texture2D(benchSky,landing).r;
    reflectedLight.indirectDiffuse*=mix(.09,1.,visibility*visibility);
    reflectedLight.indirectSpecular*=mix(.47,1.,visibility);
   }
  `);
 };
}

// The cap shares its warm albedo with unrelated revetments. Keep the sunlit
// face warm; cool the upper bed and use the actual small offsets between
// stones to bring back tonal separation at grazing angles.
function finishCoping(mat){
 mat.bumpScale=.005;
 mat.customProgramCacheKey=()=> 'baidi-coping-v2';
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 capStone;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   capStone=vec2(normal.y,position.y);
  `);
  shader.fragmentShader='varying vec2 capStone;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   #include <map_fragment>
   float bed=smoothstep(.65,.98,capStone.x);
   float lift=smoothstep(.592,.599,capStone.y);
   float edge=smoothstep(.14,.72,capStone.x)*(1.-bed);
   vec3 grain=mix(diffuseColor.rgb,vec3(.209,.197,.155),.23);
   vec3 top=grain*vec3(.86,1.22,2.20)*mix(.82,1.16,lift);
   vec3 face=diffuseColor.rgb*vec3(1.13,1.16,1.29);
   diffuseColor.rgb=mix(face,top,bed)*(1.-.56*edge);
  `);
 };
}
function button(text,act){const b=document.createElement('button');b.textContent=text;b.type='button';b.addEventListener('click',act);return b}
function libraryPages(body,rows,size,render){
 body.replaceChildren();
 body.scrollTop=0;
 if(!rows.length){
  const none=document.createElement('span');
  none.className='lib-empty';none.textContent='当前范围没有匹配项，试试「全部区域」。';
  body.append(none);return
 }
 let start=0;
 const next=button('继续显示',()=>append(true));
 next.className='lib-more';
 body.append(next);
 function append(advance){
  const entries=rows.slice(start,start+size).map(render);
  start+=entries.length;
  // Keep the focused button connected until the new page can take focus.
  next.before(...entries);
  if(advance){
   entries[0].focus({preventScroll:true});
   entries[0].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  }
  if(start===rows.length)next.remove()
 }
 append(false)
}
const partNames={
 duan_core:'断桥 · 桥体',duan_wall_stain:'断桥 · 墙面水痕',duan_wall_ochre:'断桥 · 赭色石砌',duan_wall_grey:'断桥 · 灰色石砌',duan_wall_pink:'断桥 · 浅红石砌',duan_wall_tan:'断桥 · 棕褐石砌',duan_coping:'断桥 · 压顶石',duan_ring:'断桥 · 拱券',duan_parapet:'断桥 · 栏板',duan_lamps:'断桥 · 桥灯',duan_posts:'断桥 · 栏柱',duan_sills:'断桥 · 下槛',duan_light_track:'断桥 · 灯槽',duan_bridge_toe:'断桥 · 桥脚',
 ping_platform_deck:'平湖秋月 · 平台铺面',ping_platform_base:'平湖秋月 · 平台基座',ping_platform_base_wet:'平湖秋月 · 基座水线',ping_platform_rail_stone:'平湖秋月 · 平台石栏',ping_yushulou_plinth:'御书楼 · 台基',ping_yushulou_walls:'御书楼 · 墙身',ping_yushulou_columns:'御书楼 · 立柱',ping_yushulou_wood:'御书楼 · 木构',ping_yushulou_roof_lower:'御书楼 · 下檐',ping_yushulou_roof_upper:'御书楼 · 上檐',ping_yuebo_plinth:'月波亭 · 台基',ping_yuebo_frame:'月波亭 · 梁架',ping_yuebo_roof:'月波亭 · 屋顶',
 ping_beiting_plinth:'碑亭 · 台基',ping_beiting_frame:'碑亭 · 梁架',ping_beiting_roof:'碑亭 · 屋顶',ping_beiting_ridges:'碑亭 · 屋脊',ping_beiting_stele:'碑亭 · 石碑',ping_bridges_deck:'平湖秋月 · 桥面',ping_bridges_piers:'平湖秋月 · 桥墩',ping_bridges_steps:'平湖秋月 · 桥阶',ping_iron_rails:'平湖秋月 · 铁栏杆',ping_d16_yushulou_lattice:'御书楼 · 格扇',ping_d16_yushulou_eave:'御书楼 · 檐口'
};
function byName(n){return n.replace(/\b(?:ping|duan)_\w+/g,key=>partNames[key]||key).replace(/^willow /,'垂柳 ').replace(/^peach /,'桃树 ').replace(/^camphor /,'香樟 ').replace(/^次林 /,'次生林 ').replace(/_/g,' ').replace(/^12 /,'')}
function layerName(s){return s.replace(/^[0-9]+[a-z]*\s*/,'').split('|')[0].trim()}
async function repairTinyNormals(g,id,checkpoint){
 if(![48,49,50,51,52,54,227,346,364,419].includes(id))return;
 const pos=g.attributes.position,n=g.attributes.normal,idx=g.index.array;
 const bad=new Map();let normalized=0,derived=0,isolated=0;
 for(let i=0;i<n.count;i++){
  if(i%32768===0)await checkpoint();
  const x=n.getX(i),y=n.getY(i),z=n.getZ(i),l2=x*x+y*y+z*z;
  if(Math.abs(l2-1)<=.021)continue;
  if(l2===0){bad.set(i,{area:0});continue;}
  const v=1/Math.sqrt(l2);n.setXYZ(i,x*v,y*v,z*v);normalized++;
 }
 if(bad.size){
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<idx.length;i+=3){
   if(i%49152===0)await checkpoint();
   if(!bad.has(idx[i])&&!bad.has(idx[i+1])&&!bad.has(idx[i+2]))continue;
   a.fromBufferAttribute(pos,idx[i]);b.fromBufferAttribute(pos,idx[i+1]).sub(a);c.fromBufferAttribute(pos,idx[i+2]).sub(a);
   b.cross(c);const area=b.lengthSq();if(area<1e-34)continue;
   for(let j=0;j<3;j++){
    let record=bad.get(idx[i+j]);
    if(record&&area>record.area){record.area=area;record.dir=b.clone().normalize();}
   }
  }
  for(let [i,record] of bad){
   if(record.area){const {x,y,z}=record.dir;n.setXYZ(i,x,y,z);derived++}
   else isolated++;
  }
 }
 if(normalized||derived)n.needsUpdate=true;
 return {normalized,derived,isolated};
}
function releaseGroup(ob){
 ob.removeFromParent();
 ob.userData.rig?.dispose();
 if(ob.userData.waveMesh)retire(ob.userData.waveMesh);
 ob.traverse(q=>{if(q.isInstancedMesh)retire(q)})
}
// Average sRGB colour of every baseColorTexture in guide/detail/tex, measured
// offline from the local source files (~0.9 KB inline, no extra downloads).
// While a texture is still in flight the shared Texture shows a 1×1 canvas of
// this colour instead of three's empty (black) image, so a freshly opened item
// reads as its own material rather than a dark blob. When the real file
// arrives, TextureLoader overwrites image and bumps needsUpdate itself, so the
// settled frame is identical to the previous behaviour.
const TEX_AVG={'tex/d01a1cbadd402ca039a76d59.jpg':[0.318,0.294,0.259],'tex/12621c0ec24e4dd3c51a2598.jpg':[0.322,0.263,0.22],'tex/afb8a91d3f8d9a0916982850.jpg':[0.388,0.353,0.318],'tex/fe9013368539b5604602e64b.jpg':[0.459,0.42,0.365],'tex/764e43763490672a2067d3bd.jpg':[0.345,0.341,0.118],'tex/1c20c0ae8622ff673f6ed76a.jpg':[0.722,0.71,0.612],'tex/a7755e7e855630e7ef27c06a.jpg':[0.443,0.373,0.286],'tex/0ca5245ba70777d3e41ff456.jpg':[0.553,0.529,0.478],'tex/63ae5cd186197b40f18bc020.jpg':[0.239,0.098,0.039],'tex/9df48b66055588708d446e69.jpg':[0.302,0.31,0.306],'tex/b01a0d6ffaca341e5e8806ca.jpg':[0.482,0.412,0.345],'tex/95e1380566834aab220bd8ea.jpg':[0.518,0.463,0.408],'tex/40cea65d8aa4ee73a93b04af.jpg':[0.243,0.196,0.125],'tex/0c7e1d0a014d141dc5ba13b5.jpg':[0.553,0.467,0.373],'tex/ffebf85db82263791b5e2919.jpg':[0.446,0.392,0.289],'tex/c3ac853f224a9565177012db.jpg':[0.708,0.666,0.618],'tex/9e37f5330bd64a271e70e8f0.jpg':[0.467,0.393,0.316]};
// Keep the average-colour canvas as the failure image: TextureLoader never
// assigns image on error, so without this the mesh would stay black forever.
function texFill(texture,uri){
 if(texture.image&&texture.image.width>1)return;
 const c=document.createElement('canvas');c.width=c.height=1;
 const g=c.getContext('2d');
 const v=TEX_AVG[uri];
 g.fillStyle=v?'rgb('+v.map(x=>Math.round(x*255)).join(',')+')':'#fff';
 g.fillRect(0,0,1,1);
 texture.image=c;texture.needsUpdate=true;
 TEX_PREFILL.add(texture)
}
// r160 uploads through immutable texStorage2D sized to the placeholder (1×1),
// so the real image's later upload would overflow and fail silently. Free the
// GPU object once the file arrives; the next frame re-allocates at full size.
const TEX_PREFILL=new WeakSet();
export class InteractiveLake{
 // The walking view reuses the GLB decoder and material bindings without the
 // catalog, dialog handlers or orbit controls.
 static geometryBank(model,view){
   return Object.assign(Object.create(this.prototype),{
     model,g:{view},files:new Map(),pending:new Map(),textures:new Map(),mats:new Map()
   })
 }
 constructor(g){
  this.g=g;this.files=new Map();this.pending=new Map();this.textures=new Map();this.mats=new Map();this.ticket=0;this.active=null;this.mirror=null;
  g.closeup=key=>this.enter(String(key));
  $('lens').onchange=e=>this.enter(e.target.value);
  $('walk-in').onclick=()=>{history.replaceState(null,'','#models');$('entrance').showModal()};
  $('entrance').onclose=()=>{if(location.hash==='#models')this.remember()};
  $('all-models').onclick=()=>{$('entrance').close();$('catalog').click()};
  const quick=$('quick-lens');
  let num=0;
  for(const [spot,cameras] of Object.entries(order)){
   const group=document.createElement('optgroup');
   group.label=g.spotName(spot);
   for(const [key,label]of cameras){
    group.append(new Option(label,spot+'/'+key));num++
   }
   quick.append(group)
  }
  quick.options[0].textContent='全部机位 · '+num;
  const visit=link=>{
   const [spot,key]=link.split('/');$('entrance').close();quick.selectedIndex=0;
   this.g.go(spot);if(mobile())this.full(true);if(key!=='home')this.enter(key)
  };
  quick.onchange=()=>visit(quick.value);
  $('gallery').addEventListener('click',e=>{
   const target=e.target.closest('[data-view]');if(target)visit(target.dataset.view)
  });
  $('entrance').onclick=e=>{if(e.target===$('entrance'))$('entrance').close()};
  $('still-inline').onclick=()=>$('show-still').click();
  this.inspect=new InspectPart(this,byName);
  $('together').onclick=()=>this.inspect.back();
  $('models').onclick=()=>this.library();
  $('retry-detail').onclick=()=>this.enter(...this.retry);
  $('expand').onclick=()=>this.full(!document.body.classList.contains('fullmodel'));
  $('library').onclick=e=>{if(e.target===$('library'))$('library').close()};
  // A dialog's close event is queued after focus restoration. Clear its
  // URL synchronously so an immediate second #catalog link still navigates.
  const restoreLibraryURL=()=>{if(location.hash==='#catalog')this.remember()};
  const library=$('library');
  if('onbeforetoggle' in library){
   library.addEventListener('beforetoggle',e=>{if(e.newState==='closed')restoreLibraryURL()})
  }else library.addEventListener('close',restoreLibraryURL);
  library.onclose=()=>{if(g.view)g.view.dirty=true};
  this.libMode='thumbs';
  const refresh=e=>{
   if(!library.open||!this.model)return;
   // An indirect selection may leave focus on a result about to be removed.
   e.currentTarget.focus({preventScroll:true});
   this.results()
  };
  $('search').oninput=$('collection').onchange=refresh;
  for(const mode of ['thumbs','objects'])$('lib-'+mode).onclick=e=>{this.setMode(mode);refresh(e)};
  document.addEventListener('keydown',e=>{
    if(!this.followCtl?.state&&e.key==='Escape'&&document.body.classList.contains('fullmodel')&&!document.querySelector('dialog[open]')){
      e.preventDefault();e.stopPropagation();this.full(false)
    }
  },true);
  this.followCtl=new BridgeFollow(this);
 }
 full(flag){
  document.body.classList.toggle('fullmodel',flag);
  $('expand').setAttribute('aria-pressed',String(flag));$('expand').textContent=flag?'收起':'展开';
  $('expand').setAttribute('aria-label',flag?'收起三维画面':'展开三维画面');
  if(!this.g.trip?.playing){this.g.view?.resize?.();this.applyLens()}
 }
 async init(){
  if(this.model)return;
  if(!this.preparing)this.preparing=Promise.all([fetchOne('models.json','json'),fetchOne('matrices.bin','arrayBuffer')]).then(([d,f])=>{
    this.model=d;this.transforms=new Float32Array(f);
    if(this.transforms.length!==d.placed*16)throw Error('模型表不完整');
    this.items=new Map(d.items.map(r=>[r[1],r]));this.nameToIndex=new Map(d.names.map((s,j)=>[s,j]));
    $('collection').replaceChildren(new Option('全部区域',''),...d.groups.map((s,i)=>new Option(s.replace(/^[0-9]+[a-z]*\s*/,'').replace(/\s*\|\s*/,' · '),i)));
  }).catch(e=>{this.model=this.preparing=null;throw e});
  return this.preparing
 }
 material(q,desc,id){
  const name=q.extras.originalMaterial;
  const coping=id===215,slat=id>=224&&id<=226,landing=id===223||id===262,
        key=slat||landing?'seat:'+id+':'+name:coping?'baidi:'+name:name;
  if(this.mats.has(key))return this.mats.get(key);
  const p=q.pbrMetallicRoughness;let color=new T.Color(...p.baseColorFactor.slice(0,3));
  const gain=this.model.gain[name];if(gain)color.multiply(new T.Color(...gain));
  const alpha=p.baseColorFactor[3];
  const mat=new T.MeshStandardMaterial({color,side:T.DoubleSide,metalness:p.metallicFactor,roughness:p.roughnessFactor,transparent:alpha<1,depthWrite:alpha>=1,opacity:alpha});
  mat.name=name;
  if(p.baseColorTexture){
    const uri=desc.images[desc.textures[p.baseColorTexture.index].source].uri;
    if(!this.textures.has(uri)){
     const texture=new T.TextureLoader().load('./detail/'+uri,()=>{if(TEX_PREFILL.has(texture))texture.dispose();if(this.textureError===uri)this.textureError=null;if(this.g.view)this.g.view.dirty=true},undefined,err=>{this.textureError=uri;console.warn('贴图无法加载',uri,err);this.textures.delete(uri);this.mats.delete(key);texFill(texture,uri)});
     texture.flipY=false;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
     // 贴图晚于网格到达：先给同一张 Texture 填 1×1 均色 canvas，真图到达后
     // TextureLoader 覆盖 image 并 needsUpdate，加载完成画面与原实现一致。
     texFill(texture,uri);
     this.textures.set(uri,texture)
    }
    mat.map=this.textures.get(uri);
    if(!/展陈|纸本|玻璃|叶|绢/.test(name)){mat.bumpMap=mat.map;mat.bumpScale=/石|岩|砖|桥|苔/.test(name)?.008:.002}
  }
  if(/树叶|· 叶|林色|柳叶|冠色|春叶|碧桃叶/.test(name)){
   mat.emissive=new T.Color(.006,.012,.004);
   if(mat.map)mat.color.multiply(new T.Color(1.04,1.1,.79));
   // Full-resolution foliage shares the canopy shading of the instanced groves:
   // shaded far sides keep backlit crowns consistent.
   canopyPatch(mat,{backlit:.2,sky:.46})
  }
  bridgeStone(mat,()=>{if(this.g.view)this.g.view.dirty=true});
  if(coping)finishCoping(mat);
  if(slat)seatWood(mat,id);
  if(landing)seatContact(mat,this);
  shorelineFinish(mat);
  this.mats.set(key,mat);return mat
 }
 async page(name,signal,step=workBudget(signal),worker){
   if(this.files.has(name))return this.files.get(name);
   if(!this.pending.has(name)||this.pending.get(name).signal?.aborted){
    const load=worker?worker.read('page','./detail/'+name):fetchOne(name,'arrayBuffer',signal);
    let p=load.then(async data=>{
      await step();
      const page=await unpack(worker?data.bytes:data,this,step,worker?data:null);
      for(const [id,parts] of page){
       for(const [geometry] of parts){await step();await repairTinyNormals(geometry,id,step)}
       if(id===75||id===133)dressTerrace(id,parts)
      }
      signal?.throwIfAborted();
      this.files.set(name,page);return page
    }).finally(()=>{if(this.pending.get(name)===p)this.pending.delete(name)});
    p.signal=signal;
    this.pending.set(name,p)
   }
   return this.pending.get(name)
 }
 trim(keep=new Set(),defer=this.g.trip?.playing){
  for(let [s,p] of this.files)if(!keep.has(s)&&!this.staged?.keep?.has(s)&&!this.approach?.keep.has(s)){
   for(const pieces of p.values())for(const [g] of pieces)defer?retire(g):g.dispose();
   this.files.delete(s)
  }
 }
 syncCanvas(){
  if(this.g.trip?.playing)return;
  const v=this.g.view,c=v?.canvas;
  if(!c||!v?.camera||!c.clientHeight)return;
  // A single go() may hide and restore the dock before a ResizeObserver fires.
  if(Math.abs(v.camera.aspect-c.clientWidth/c.clientHeight)>1e-6)v.resize()
 }
 sync(destination){
  let g=this.g,show=g.mode==='three'&&g.spot&&g.route==null;
  $('catalog').hidden=$('walk-in').hidden=g.mode!=='three'||!!g.spot;
  $('near').replaceChildren();$('lens-bar').hidden=!show;this.syncCanvas();
  if(g.spot&&g.mode==='three'){
   const list=order[g.spot];$('lens').replaceChildren(...list.map(([key,title])=>new Option(title,key)));
   for(const [key,title] of list.slice(0,4)){
    let b=button(title,()=>{
     if(g.route!=null){g.go(g.spot)}
     this.enter(key);
    });b.dataset.cam=key;$('near').append(b)
   }
  }
  if(show)this.enter(destination?.key||'home',null,0,false,destination)
 }
 // At the two indoor camera markers, turn about the actual eye rather than
 // orbiting the far wall. Dolly distance controls the lens, including pinch.
 startLook(v,eye,target){
  const c=v.controls,cam=v.camera,d0=eye.distanceTo(target);
  const keys=['enablePan','enableDamping','minDistance','maxDistance','minPolarAngle','maxPolarAngle','rotateSpeed'];
  const prev=Object.fromEntries(keys.map(k=>[k,c[k]])),zoom=cam.zoom;
  const fix=new T.Vector3();
  const lock=()=>{
   const d=cam.position.distanceTo(c.target);
   fix.subVectors(eye,cam.position);c.target.add(fix);cam.position.copy(eye);
   const next=zoom*d0/Math.max(d0/4,d);
   if(Math.abs(next-cam.zoom)>1e-7){cam.zoom=next;cam.updateProjectionMatrix()}
   cam.updateMatrixWorld()
  };
  // Clear inertia from a previous exterior orbit before binding the new eye.
  c.enableDamping=false;c.update();cam.position.copy(eye);c.target.copy(target);
  Object.assign(c,{enablePan:false,minDistance:d0/4,maxDistance:d0*1.14,minPolarAngle:.065,maxPolarAngle:Math.PI-.065,rotateSpeed:mobile()?.47:.65});
  c.addEventListener('change',lock);c.update();lock();
  this.stopLook=()=>{
   c.removeEventListener('change',lock);
   Object.assign(c,prev);cam.zoom=zoom;cam.updateProjectionMatrix();this.stopLook=null
  }
 }
 restore(){
  this.stopLook?.();
  const state=this.active;if(!state)return;
  for(let [m,flag] of state.old)m.visible=flag;
  if(state.dusk)duskGround(false);
  if(state.air){
   dawnAir(state.root,false);dawnAir(state.v.glb,false);
  }
  state.clock?.dispose();state.hall?.dispose();releaseGroup(state.root);
  const v=state.v;
  if(this.mirror){this.mirror.dispose(retire);this.mirror=null}
  v.scene.background=state.bg;v.scene.fog=state.fog;
  if(state.lamps)for(const [m,intensity]of state.lamps)m.intensity=intensity;
  if(state.sun){state.sun.castShadow=false;state.sun.position.copy(state.sunPos);state.sun.target=state.oldT;state.sun.intensity=state.intensity}
  v.renderer.shadowMap.enabled=false;v.dirty=true;this.active=null
 }
 progress(message,done=0,total=0){
  this.pendingView=!!message;
  $('veil').hidden=!message;
  $('retry-detail').hidden=true;
  if(!message)return;
  $('veil-label').textContent=message;
  const bar=$('detail-progress');
  if(total){bar.max=total;bar.value=done}
  else bar.removeAttribute('value');
 }
 nearSite(v,site){
  const eye=v.camera.position;
  return Math.abs(eye.y)<1500&&eye.distanceToSquared(site)<1500*1500;
 }
 takeOver(){
  const v=this.g.view;
  // An unfinished approach has no usable close-up. clear() in go() retires
  // the generation, restores the overview materials and clears the URL.
  if(this.pendingView||this.active?.site&&!this.nearSite(v,this.active.site)){
   this.g.go('overview');
  }else ++this.ticket; // keep an already mounted, nearby scene under user control
  v.tween=null;v.dirty=true;
 }
 clear(keepFull=false){
  if(!this.g.trip?.playing)this.cancelPreload();
  this.progress(null);
  this.inspect.reset();
  ++this.ticket;this.followCtl?.stop(false);this.ready=false;this.followCtl?.syncVis();this.restore();this.trim();
  document.body.classList.remove('solo');
  this.size=0;this.lastLens=null;
  $('show-still').textContent='看渲染';
  const v=this.g.view;if(v?.camera){if(this.originalFar)v.camera.far=this.originalFar;v.camera.near=2;v.camera.fov=46;v.camera.updateProjectionMatrix();v.controls.minDistance=42;v.controls.maxDistance=Math.max(9000,v.radius*3.4);v.controls.maxPolarAngle=1.42;v.dirty=true}
  if(!keepFull&&document.body.classList.contains('fullmodel'))this.full(false);
  $('lens-bar').hidden=true;this.syncCanvas();this.key=null;this.ready=false
 }
 applyLens(){
  let v=this.g.view;if(!v?.camera||!this.model||!this.key)return;
  const c=this.model.cameras[this.key];
  v.camera.fov=c?Math.min(86,2*Math.atan(Math.tan(c[2]*Math.PI/360)/fieldAspect(v.camera.aspect))*180/Math.PI):46;
  if(this.key==='F5')v.camera.fov=mobile()?38:23;
  // Keep the tip of the reflected pagoda above the navigation on short displays.
  if(this.key==='F6')v.camera.fov=mobile()?46:Math.max(38,Math.min(44,38+(760-v.canvas.clientHeight)/80));
  if(this.key==='F7')v.camera.fov=Math.max(v.camera.fov,mobile()?73:57);
  if(this.key==='item')this.fitSingle();
  v.camera.updateProjectionMatrix();v.dirty=true
 }
 hasStill(key){return ['G1','G2','G3','G4','258','455','560','100','760','1100','1330','390','948','A2','A3','A5','B5','C6','D3','E3','E7','F2','F7'].includes(key)}
 remember(key){
   const {spot,route}=this.g;
   const url=spot?'#'+spot+(route!=null?'/route'+(route+1):key&&key!=='home'?'/'+key:''):'';
   if(location.hash!==url)history.replaceState(null,'',location.pathname+location.search+url)
 }
 fitSingle(){
   const v=this.g.view,c=v.camera,r=this.size;
   if(!r)return;
   const half=c.fov*Math.PI/360;
   const theta=Math.min(half,Math.atan(Math.tan(half)*c.aspect));
   const length=r/(Math.sin(theta)*.78);
   const d=c.position.clone().sub(v.controls.target).normalize();
   v.controls.maxDistance=Math.max(length*4,r*12);
   v.controls.minDistance=Math.min(r*.025,.13);
   c.near=Math.max(.0001,r/1900);c.far=Math.max(this.originalFar,length*7);
   c.position.copy(v.controls.target).addScaledVector(d,length);
   v.controls.update();c.updateProjectionMatrix();v.dirty=true
 }
 pages(plan){return new Set([...plan.keys()].map(id=>this.model.src[id].file))}
 cancelPreload(){
  if(!this.staged&&!this.approach)return;
  for(const job of [this.staged,this.approach])if(job){
   job.controller.abort();
   // Three still polls a program during compileAsync. Do not dispose its
   // material until that poll exits, even though mounting is forbidden now.
   job.promise.then(()=>{
    if(job.bundle){job.bundle.mirror?.dispose(retire);releaseGroup(job.bundle.node)}
   });
  }
  this.staged=this.approach=null;
  this.trim(this.active?this.pages(this.active.plan):new Set(),true);
 }
 preload(spot,key,pose){
  const timing={key,chapter:this.g.trip.index+1,prewarmStart:performance.now()};
  this.g.trip.timeline.push(timing);
  const v=this.g.view,job=this.staged={spot,key,timing,controller:new AbortController()};
  const signal=job.controller.signal;
  const current=()=>!signal.aborted&&this.staged===job&&!v.disposed;
  let worker;
  job.promise=(async()=>{
   const checkpoint=workBudget(signal);
   await checkpoint(true);
   worker=decoder(signal);
   await this.init();
   if(!current())return null;
   const c=this.model.cameras[key];
   const [a,b]=pose||[new T.Vector3(...c[0]),new T.Vector3(...c[0]).addScaledVector(new T.Vector3(...c[1]),c[3])];
   const plan=await this.plan(nearCamera(key)?'boat':spot,key,a,b,null,0,checkpoint);
   if(!current())return null;
   job.keep=this.pages(plan);
   await checkpoint();
   const bundle=await this.assemble({spot,key,a,b,plan,keep:job.keep,current,signal,worker,checkpoint});
   if(!bundle)return null;
   timing.geoReady=performance.now();job.bundle=bundle;
   if(!current())return null;
   dawnAir(bundle.node,true);
   if(waveRegion(key)?.name==='boat'){
    const {loadMoor}=await import('./moor.js');
    if(!current())return null;
    const rig=await loadMoor(bundle.node);
    if(!current()){rig.dispose();return null}
    bundle.node.userData.rig=rig;
   }
   bundle.mirror=await prewarm(v,bundle.node,spot,key,checkpoint,worker);
   if(current())timing.mirrorReady=performance.now();
   return current()?bundle:null
  })().catch(e=>{
   if(!signal.aborted)console.warn('巡游预热失败，抵达时重新装入',e);
   if(current()&&job.bundle){releaseGroup(job.bundle.node);job.bundle=null}
   return null
  }).finally(()=>worker?.close());
 }
 async assemble({spot,key,a,b,plan,keep,item,current,signal,nearOnly=false,worker,checkpoint=workBudget(signal)}){
   const d=this.model,v=this.g.view;
   // Start the largest outstanding pages first so a long mesh does
   // not serialize the tail of the load. Reuse any already resident pages.
   const names=new Set(),node=new T.Group(),wait=Array.from(keep)
    .sort((a,b)=>d.files[b][0]-d.files[a][0]);
   const skip=new Set([...plan.values()].flat());
   const localWood=!item&&(key==='B5'||key==='390')?{key,material:this.material.bind(this)}:null;
   const trees=item?new T.Group():grove(d,this.transforms,skip,a,b,spot==='lei',localWood,checkpoint);
   const hills=item||nearOnly?new T.Group():forest(d,this.transforms,skip,a,b,spot==='lei',checkpoint);
   node.name=d.revision+' · 三维实景层';
   let done=0;
   const step=async()=>{while(wait.length&&current()){
    const pageName=wait.shift();
    if(signal)await checkpoint(true);
    await this.page(pageName,signal,checkpoint,worker);
    if(!current())return;
    if(!signal)this.progress('精细模型　'+(++done)+' / '+keep.size,done,keep.size)
   }};
   const [ridge,plants,probes]=await Promise.all([hills,trees,key.startsWith('G')&&v.renderer.capabilities.isWebGL2?hallData():null,...Array.from({length:signal?2:mobile()?4:5},step)]);
   node.add(plants,ridge);
   if(!current()){releaseGroup(node);return null}
   try{
   let total=0,placed=0;
   for(let [id,indices] of plan){
    const rec=d.src[id];const meshes=this.files.get(rec.file).get(+id);
    for(const [original,mat] of meshes){
     await checkpoint();
     if(!current()){releaseGroup(node);return null}
     const chunks=!item&&(id===29||id===46)?await chainStrips(original,checkpoint):[original];
     for(const geom of chunks){
      if(chunks.length>1)await checkpoint();
      let o;
      if(indices.length===1){
       o=new T.Mesh(geom,mat);o.matrix.fromArray(this.transforms,indices[0]*16);o.matrixAutoUpdate=false
      }else{
       o=new T.InstancedMesh(geom,mat,indices.length);
       for(let j=0;j<indices.length;j++){
        if(!(j%512))await checkpoint();
        o.setMatrixAt(j,M.fromArray(this.transforms,indices[j]*16))
       }
       o.computeBoundingSphere()
      }
      o.castShadow=!mat.transparent;o.receiveShadow=true;o.name=rec.n;o.userData.original=id;o.userData.placements=indices;
      node.add(o)
     }
    }
    for(const j of plan.labels.get(id))names.add(d.names[j]);
    total+=rec.t*indices.length;placed+=indices.length
   }
   return {node,plan,keep,names,probes,total,placed}
   }catch(e){releaseGroup(node);throw e}
 }
 async enter(key,item=null,instance=0,wide=false,destination=null){
  const g=this.g,v=g.view;if(!v?.camera||g.mode!=='three'||!g.spot||g.route!=null)return;
  this.stopLook?.();this.followCtl?.stop(false);
  this.inspect.enter(item);
  let serial=++this.ticket;this.ready=false;this.key=key;
  this.g4anchor=null;
  this.retry=[key,item,instance,wide];
  this.progress('正在展开'+g.spotName(g.spot));
  $('lens-bar').hidden=false;$('load-state').textContent='正在载入精细模型…';
  for(let b of $('near').children)b.setAttribute('aria-pressed',String(b.dataset.cam===key));
  $('lens').querySelector('option[value="item"]')?.remove();
  if(item){const op=new Option('单件展示','item');op.disabled=true;$('lens').add(op,0)}
  $('lens').value=key;
  $('still-inline').hidden=!this.hasStill(key);
  this.followCtl?.syncVis();
  if(!item)this.lastLens=key;
  document.body.classList.toggle('solo',!!item);this.syncCanvas();
  const local=item&&(this.inspect.bookmark?.detail||closeups[item[0]]);
  const switcher=$('part-size');
  switcher.hidden=!local;
  switcher.textContent=wide?'局部':'全件';
  switcher.setAttribute('aria-label',wide?'放大局部细节':'查看完整构件');
  switcher.onclick=local?()=>this.enter('item',item,instance,!wide):null;
  $('show-still').textContent=!item&&this.hasStill(key)?'同机位渲染':'看渲染';
  this.remember(item?'mesh-'+item[1]+(instance?'-'+instance:''):key);
  try{
   if(!this.model)await this.init();
   if(serial!==this.ticket)return;
   const d=this.model,spot=g.spot;
   if(!this.originalFar)this.originalFar=v.camera.far;
   v.camera.far=this.originalFar;this.size=0;
   v.controls.maxDistance=Math.max(9000,v.radius*3.4);
   v.controls.minDistance=.22;v.controls.maxPolarAngle=Math.PI*.69;v.camera.near=.048;
   const oldFov=v.camera.fov;
   this.applyLens();
   let a,b,focus=nearCamera(key)?'boat':spot;
   if(item){
    const [k,j,,at]=item,u=d.src[k];
    M.fromArray(this.transforms,16*(at+instance));b=new T.Vector3(...u.c).applyMatrix4(M);
    const crop=local&&!wide;
    if(crop)b.set(...local.at).applyMatrix4(M);
    const radius=this.size=Math.max(.001,(crop?local.r*.97:u.r)*M.getMaxScaleOnAxis());
    a=b.clone().add((crop?new T.Vector3(...local.dir).transformDirection(M):new T.Vector3(.59,.34,1).normalize()).multiplyScalar(radius*3.15));
    v.controls.maxDistance=Math.max(v.controls.maxDistance,4*radius);v.camera.near=Math.max(.018,radius/1200);
    v.tween=null;v.camera.position.copy(a);v.controls.target.copy(b);this.fitSingle();a.copy(v.camera.position);
   }else if(key==='home'){
    [a,b]=destination?.pose||v.spotPose(spot);
   }else{
    const c=d.cameras[key];if(!c)return;
    a=new T.Vector3(...c[0]);b=a.clone().addScaledVector(new T.Vector3(...c[1]),c[3]);
    // The first survey cameras at these positions hit a tree and a nearby wall.
    // Keep the recorded Blender locators untouched, fly above the F5 locator and
    // move F6 lakeward. Both look at the tower in the same coordinates.
    if(key==='F5'){a.y+=39;b.set(482.67,48,1232)}
    if(key==='F6'){a.add(new T.Vector3(-432,1,-408));b.set(482.67,41,1232)}
    // weblook/review.md: the recorded G4 locator puts the full-height column
    // dead centre of the side-window joinery. Slide rig and aim point together
    // along the horizontal screen-right axis by real metres so the column
    // clears the middle. View direction, free orbit, hash restore, every other
    // camera and the recorded anchor (kept for the near fill light) untouched.
    if(key==='G4'){
     this.g4anchor=a.clone();
     const side=new T.Vector3(-c[1][2],0,c[1][0]).normalize();
     a.addScaledVector(side,G4_SIDE);b.addScaledVector(side,G4_SIDE)
    }
   }
   if(!item){
    if(destination?.pose)[a,b]=destination.pose;
    const distance=v.camera.position.distanceTo(a);
    if(distance>75&&!['G1','G2','G3','G4'].includes(key)){
     v.tweenCamera(a,b,destination?.duration||Math.min(3250,1050+distance*.59));
     Object.assign(v.tween,{fromFov:oldFov,toFov:v.camera.fov});
    }else{
     v.tween=null;v.camera.position.copy(a);v.controls.target.copy(b);
    }
   }
   const job=this.staged;
   const match=job&&g.trip.playing&&job.key===key&&job.spot===spot;
   if(job&&!match)this.cancelPreload();
   const current=()=>serial===this.ticket&&g.view===v&&!v.disposed;
   this.restore();
   if(key==='G1'||key==='G2')this.startLook(v,a,b);
   let bundle=match?await job.promise:null;
   if(!current())return;
   if(match){
    this.staged=null;
    if(bundle){
     // Reserve the approaching destination independently of the next
     // prefetch. The 3.45 s descent is useful work time for its successor.
     this.approach=job;
     g.trip.prepareNext();
    }
   }
   if(!bundle){
    const plan=await this.plan(focus,key,a,b,item,instance),keep=this.pages(plan);
    if(!current())return;
    this.trim(keep);
    bundle=await this.assemble({spot,key,a,b,plan,keep,item,current});
   }
   if(!bundle)return;
   const {node,plan,keep,names,probes,total,placed}=bundle;
   const arrived=()=>item||v.camera.position.distanceToSquared(a)<=180*180&&this.nearSite(v,b);
   // A missing tween can equally mean the flight was cancelled. Check the
   // actual eye and destination again after IO and every animation yield.
   while(current()&&!arrived()&&v.tween)
    await new Promise(requestAnimationFrame);
   if(match&&this.approach===job)this.approach=null;
   if(!current()||!arrived()){
    if(!match||!job.controller.signal.aborted){bundle.mirror?.dispose();releaseGroup(node)}
    if(current())this.takeOver();
    return
   }
   let old=new Map(),water;
   const hide=m=>{if(!old.has(m))old.set(m,m.visible);m.visible=false};
   if(item)hide(v.glb);else v.glb?.traverse(m=>{
    const n=m.userData?.name||m.name;
    if(n.startsWith('西湖  |  统一水平基准')||n.startsWith('西湖__|__统一水平基准')){m.traverse(x=>{if(x.isMesh)water=x})}
    const row=this.items.get(this.nameToIndex.get(n));
    if(names.has(n)||n==='同位树冠'||n.startsWith('南阶 · 植')||row&&[39,41,43].includes(row[2]))hide(m);
    if(m.isInstancedMesh && m.name.startsWith('同位实例 '))hide(m)
   });
   if(!item&&plan.has(2)){
    if(water)hide(water);
    water=node.children.find(m=>m.userData.original===2);
    water.castShadow=false;water.receiveShadow=false;
   }
   v.scene.add(node);node.updateMatrixWorld(true);
   this.active={v,root:node,old,placed,total,plan,names,site:item?null:b.clone(),bg:v.scene.background,fog:v.scene.fog};
   if(probes)this.active.hall=new Hall(v,node,probes,key);
   this.light(v,a,b,key,water,bundle.mirror);
   this.active.air=!item;
   this.active.dusk=!item&&this.g.spot==='lei';
   if(this.active.air){
    dawnAir(node,true);dawnAir(v.glb,true);
   }
   if(this.active.dusk)duskGround(true);
   if(!item&&plan.has(2)&&this.mirror&&waveRegion(key)){
    this.active.clock=new LakeTime(v,this.mirror,waveRegion(key),node);
   }
   if(item){v.scene.background=new T.Color(0xe4dfd3);v.scene.fog=null}
   this.trim(keep);this.ready=true;this.progress(null);
   $('gl').classList.remove('arrive');
   requestAnimationFrame(()=>{if(serial===this.ticket)$('gl').classList.add('arrive')});this.followCtl?.syncVis();v.dirty=true;
   $('load-state').textContent=item?((local&&!wide?'局部 · ':'')+byName(d.names[item[1]])):lookHint(this.stopLook);
   $('load-state').title=placed+' 次放置，'+total.toLocaleString()+' 个三角面';
   this.lastError=null
  }catch(err){if(serial===this.ticket){this.lastError=String(err);this.progress(null);$('retry-detail').hidden=false;
   $('load-state').textContent='精模未载入';this.restore();v.focusSpot(g.spot,true);v.dirty=true;console.warn(err)}}
 }
 async plan(spot,key,cam,aim,item,instance,checkpoint){
  const d=this.model,out=new Map();out.labels=new Map();let triangles=0;
  const add=([id,j,col,at,n],index=0)=>{
   if(!out.has(id)){out.set(id,[]);out.labels.set(id,new Set())}
   if(!out.get(id).includes(at+index)){
    out.get(id).push(at+index);out.labels.get(id).add(j);triangles+=d.src[id].t
   }
  };
  if(item){add(item,instance);return out}
  const primary=layers[spot],near=[];let extra=0;
  const bridgeWater=spot==='duan',movingLake=bridgeWater||!!waveRegion(key);
  const internal=key.startsWith('G')||key==='C6';
  let work=0;
  for(const row of d.items){
    if(checkpoint&&!(work++%128))await checkpoint();
    const [id,j,col,at,n,x,y,z]=row,u=d.src[id],group=d.groups[col],name=d.names[j];
    // These detached roof, window and sill meshes are over 270 metres away,
    // outside the radius used for small details, but visible across the water.
    if((spot==='duan'||spot==='boat'||spot==='ping')&&group.startsWith('02b ')){add(row);continue}
    // The first layer of trees on the Beishan Road slope is backlit in A2.
    if(bridgeWater&&n===1&&id>=5&&id<=10&&(
      Math.hypot(x-542,z+1926)<16||
      Math.hypot(x-484,z+1832)<19||
      Math.hypot(x-555,z+1862)<17||
      Math.hypot(x-606,z+1884)<14)){add(row);extra+=u.t;continue}
    if(movingLake&&id===2){add(row);continue}
    if(primary.includes(u.layer)&&!(spot==='boat'&&u.layer==='03'&&!name.startsWith('白堤'))){
     add(row);continue
    }
    if((key==='F5'||key==='F6')&&id===0){add(row);continue}
    if(id===1||id===3||id===4||group.startsWith('02m ')||group.startsWith('02g ')){add(row);continue}
    if(spot==='su'&&(id===33||((key==='E5'||key==='E6'||key==='E3')&&(id===0||id>=431&&id<=445)))){add(row);continue}
    if(spot==='boat'&&name.startsWith('白堤 · 凳缘')){add(row);continue}
    if(spot==='boat'&&((key==='B5'&&['peach · 231','peach · 229'].includes(name))||(key==='455'&&['peach · 225','peach · 223'].includes(name)))){add(row);continue}
    if(spot==='boat'&&((id>=211&&id<=229)||(id>=289&&id<=291))){add(row);continue}
    // Root plates, bark, fallen leaves and ground-cover reuse the same mesh pages
    // as the benches. Select individual tufts by distance to the camera.
    if(spot==='boat'&&id>=230&&id<=241){
      const reach=mobile()?5.65:7.85;
      for(let k=0;k<n;k++){
        if(checkpoint&&!(work++%256))await checkpoint();
        M.fromArray(this.transforms,16*(at+k));
        C.fromArray(u.c).applyMatrix4(M);
        if(C.distanceTo(cam)<reach+(n===1?u.r:0))add(row,k);
      }
      continue
    }
    if(u.layer==='land'||u.layer==='03')continue;
    // R47 ray tests identify the original trees framing the gate and window.
    // Reserve the visible full meshes before filling remaining space by distance.
    if(spot==='ping'&&((['G1','G3','C6'].includes(key)&&[177,164,160,167,170].includes(id))||(key==='G2'&&id===157))){add(row);continue}
    if(spot==='ping'&&internal&&name==='camphor · 292'){add(row);continue}
    if(spot==='ping'&&[178,179,180,181,182].includes(id)){add(row);continue}
    if(spot==='ping'&&internal&&(group.startsWith('02n')||name.startsWith('孤山路 · '))){add(row);continue}
    if(spot==='ping'&&!internal&&[157,158].includes(id)){add(row);continue}
    if(spot==='boat'&&((key==='390'&&[155,156].includes(id))||(key==='455'&&[153,154].includes(id)))){add(row);continue}
    if(spot==='su'&&group.startsWith('11g')){add(row);continue}
    const radius=spot==='lei'?100:spot==='san'?58:spot==='ping'?37:spot==='duan'?52:41;
    if(n>1){ // do not expand out-of-range forest stands into thousands of draw calls
     if(Math.hypot(x-aim.x,z-aim.z)>radius+220)continue;
     for(let k=0;k<n;k++){
      if(checkpoint&&!(work++%256))await checkpoint();
      M.fromArray(this.transforms,16*(at+k));C.fromArray(u.c).applyMatrix4(M);let distance=Math.min(C.distanceTo(aim),C.distanceTo(cam));
      if(distance<radius)near.push([distance,row,k])
     }
     continue
    }
    C.set(x,y,z);let dist=Math.min(C.distanceTo(aim),C.distanceTo(cam));
    if(dist>radius+Math.min(u.r,6))continue;
    if(group.startsWith('05')||group.startsWith('11e'))dist*=.55;
    near.push([dist,row,0])
  }
  near.sort((a,b)=>a[0]-b[0]);
  const limit=spot==='boat'?triangles+450000:spot==='ping'?Math.max(triangles+360000,2250000):spot==='lei'?1760000:2140000+extra+(movingLake?d.src[2].t:0);
  const files=new Set([...out.keys()].map(i=>d.src[i].file));
  let sum=0;
  for(const [distance,row,k] of near){
   if(checkpoint&&!(work++%256))await checkpoint();
   const u=d.src[row[0]],unseen=!files.has(u.file);
   if(u.t+triangles>limit||unseen&&sum+d.files[u.file][0]>53000000)continue;
   add(row,k);if(unseen){files.add(u.file);sum+=d.files[u.file][0]}
  }
  // The waterline continues past the general distance cutoff. Reuse the existing
  // 05-0.glb instances after budgeting so no nearer foliage is displaced.
  if(spot==='boat'&&['390','455','B4'].includes(key)){
    const rocks=key==='390'?
      ['湿石.182','湿石.191','湿石.190','湿石.205','湿石.173','湿石.162','湿石.158','湿石.152','湿石.144','湿石.123']:
      ['湿石.150','湿石.197','湿石.113','湿石.170','湿石.156','湿石.120','湿石.116','湿石.198','湿石.179','湿石.153','湿石.199','湿石.196'];
    for(const name of rocks){
      const row=this.items.get(this.nameToIndex.get(name));
      if(row&&d.src[row[0]].file==='05-0.glb')add(row);
    }
  }
  return out
 }
 light(v,a,b,key,water,mirror){
  const state=this.active;let interior=key.startsWith('G');
  v.scene.background=new T.Color(0xb1c7d6);
  v.scene.fog=new T.FogExp2(0xbccdd0,state.hall?.000412:interior?.0021:state.plan.has(54)&&key!=='item'?.00144:.00072);
  const sun=v.scene.children.find(o=>o.isDirectionalLight);
  const lit=this.g.spot,edge=key==='item';
  if(!edge){state.sky=skylight(lit,v);state.root.add(state.sky)}
  // Low sun. Approximate the broad sky reflected from the lake and south terraces.
  // Keep it in world space for the whole exterior. Removed with the local scene.
  if(!edge&&!interior&&(lit==='ping'||lit==='lei')){
   const lake=lit==='ping';
   const bounce=new T.HemisphereLight(0xcaddf5,0x766e62,lake?1.2:.46);
   bounce.position.set(.02,-.35,1).normalize();
   state.root.add(bounce);
  }
  state.lamps=new Map();
  for(const lamp of v.scene.children)if((lamp.isHemisphereLight||lamp.isDirectionalLight)&&lamp!==sun){
   state.lamps.set(lamp,lamp.intensity);
   lamp.intensity=lamp.isHemisphereLight?(state.hall?.72:interior?.46:lit==='san'?1.5:edge?1.34:1.04):interior?.13:.38
  }
  // Foliage shades against the same world sun the scene uses, for every view.
  setCanopySun(new T.Vector3(...(edge?[1,.88,.56]:solarDirection(lit))));
  if(sun){
   state.sun=sun;state.sunPos=sun.position.clone();state.oldT=sun.target;state.intensity=sun.intensity;
   let center=b.clone();
   if(this.g.spot==='lei'&&key!=='item'&&(!key.startsWith('F')||key==='F5'||key==='F6'))center.set(482.67,55,1232);
   let pivot=new T.Object3D();pivot.position.copy(center);state.root.add(pivot);
   sun.target=pivot;
   const extent=key==='item'?Math.max(.04,this.size*1.15):interior?15:this.g.spot==='lei'?90:Math.min(72,Math.max(18,b.distanceTo(a)*.61));
   // Morning sun from Blender world azimuth 76.37, elevation 5.85. Three uses X east, Y up and -Z north.
   const sunDir=edge?[1,.88,.56]:solarDirection(lit);
   sun.position.copy(center).add(new T.Vector3(...sunDir).normalize().multiplyScalar(3.2*extent));
   sun.intensity=state.hall?2.32:interior?1.65:lit==='san'&&!edge?3.15:lit==='lei'?2.75:2.48;sun.castShadow=true;
   Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,near:Math.min(.1,extent*.1),far:extent*8});
   sun.shadow.camera.updateProjectionMatrix();
   sun.shadow.mapSize.setScalar(mobile()?1024:2048);// At the bridge the nearly grazing sun skips columns on 1024 px shadow maps.
   state.arm=3.2*extent;
   state.power=[sun.intensity,...[...state.lamps.keys()].map(o=>o.intensity)];
   const bridge=state.plan.has(54)&&!edge,halfRes=bridge&&mobile();
   sun.shadow.normalBias=extent*(halfRes?.00102:bridge?.00039:.00028);
   sun.shadow.bias=halfRes?-.00039:bridge?-.00021:-.00017;
   v.renderer.shadowMap.enabled=true;v.renderer.shadowMap.type=T.PCFSoftShadowMap;
   v.renderer.shadowMap.autoUpdate=false;v.renderer.shadowMap.needsUpdate=true;
  }
  if(interior){
   if(key==='G4'){
    const glow=new T.PointLight(0xffe7c6,15,7.5,1.8);
    glow.position.copy(this.g4anchor||a).add(new T.Vector3(.18,.76,.55));state.root.add(glow)
    const windowLight=new T.DirectionalLight(0xffe6c7,1.22);windowLight.position.set(.87,.1,.72);state.root.add(windowLight)
   }
   const lamp=new T.PointLight(0xffd7a8,.92,7,2);
   if(key==='G1'||key==='G3'){
    const skyBounce=new T.PointLight(0xc9deff,state.hall?38:32,8.85,1.8);
    if(state.hall)skyBounce.position.set(-27.68,5.35,-881.62);
    else {skyBounce.position.copy(a).addScaledVector(b.clone().sub(a).normalize(),14.8);skyBounce.position.y=5.8}
    state.root.add(skyBounce)
   }
   lamp.position.set(-22.2,4.2,-875.45);state.root.add(lamp)
   if(state.hall){
    // Positions and directions retained from the two packed exhibition lights.
    for(const [position,dir,power,cone] of [[[-22.359577,4.15,-872.666443],[-.66013,-.47581,-.58124],5.11,.4974],[[-19.552,4.15,-875.107],[-.55935,-.32175,-.76394],7.78,.4014]]){
      const l=new T.SpotLight(0xffe2c5,power,7.5,cone,.802,2);
      l.position.set(...position);l.target.position.copy(l.position).add(new T.Vector3(...dir));state.root.add(l,l.target)
    }
   }
  }
  if(lit==='san'&&!edge){
   const bounce=new T.DirectionalLight(0xbacdd1,.34);
   bounce.position.set(-.57,-.46,-1);state.root.add(bounce)
  }
  if(key==='258'||key==='100'||key==='A5'){
   const under=new T.DirectionalLight(0xbbd5d7,.42);
   under.position.set(.96,-1,.17);state.root.add(under)
  }
  if(water&&water.visible&&key!=='item'){
   if(mirror){
    mirror.surface=water;mirror.original=water.material;water.material=mirror.mat;
   }
   this.mirror=mirror||new LakeReflection(v,water,key==='G2');
  }else mirror?.dispose();
 }
 before(v){if(this.active&&this.active.v===v){this.active.hall?.update(this.mirror?.surface);this.mirror?.update()}}
 async library(all=false){
  const serial=this.ticket;
  try{await this.init()}catch(e){
   this.remember(this.key);
   if(!$('entrance').open)$('entrance').showModal();
   $('all-models').textContent='重试加载图鉴';
   return
  }
  if(serial!==this.ticket||this.g.mode!=='three'||$('library').open)return;
  $('all-models').textContent='全部构件 →';
  $('search').value='';
  this.setMode('thumbs');
  const key=this.key||'home',g=this.g.spot;
  const col=key.startsWith('G')?37:nearCamera(key)?9:({duan:3,ping:4,san:14,su:24,lei:21})[g];
  $('collection').value=all||this.key==='item'?'':String(col);this.results();$('library').showModal()
 }
 results(){
  const d=this.model,v=$('collection').value,t=$('search').value.trim().toLowerCase();
  let rows=d.items.filter(([id,j,c])=>(!v||c===+v)&&(d.names[j]+d.src[id].n+layerName(d.groups[c])+byName(d.names[j])).toLowerCase().includes(t));
  if(t)rows.sort((a,b)=>+d.names[b[1]].toLowerCase().includes(t)-d.names[a[1]].toLowerCase().includes(t));
  $('lib-info').textContent=rows.length.toLocaleString()+' 项 · '+new Set(rows.map(a=>a[0])).size.toLocaleString()+' 种网格';
  if(this.libMode==='objects')this.objects(rows);else this.thumbs(rows)
 }
 setMode(mode){
  this.libMode=mode;
  $('lib-thumbs').setAttribute('aria-pressed',String(mode==='thumbs'));
  $('lib-objects').setAttribute('aria-pressed',String(mode==='objects'));
 }
 openItem(item){
  $('library').close();
  const c=item[2],spot=[4,5,6,11,12,33,37,38,47].includes(c)?'ping':[14,17,29,35,36].includes(c)?'san':[16,18,24,25,28,39,43,45].includes(c)?'su':[15,20,21,22,23,27,30,41].includes(c)?'lei':[3,7,8,9,10,13].includes(c)?'duan':this.g.spot||'ping';
  const large=document.body.classList.contains('fullmodel');
  if(this.g.spot!==spot||this.g.route!=null)this.g.go(spot);
  this.inspect.reset();if(large||mobile())this.full(true);
  this.enter('item',item).then(()=>{
   if(this.key==='item'&&this.ready)$('together').focus({preventScroll:true})
  })
 }
 objects(rows){
  const d=this.model,body=$('lib-results');
  $('lib-gallery').hidden=true;$('lib-gallery').replaceChildren();
  body.hidden=false;
  libraryPages(body,rows,70,item=>{
   const u=d.src[item[0]],entry=button(byName(d.names[item[1]]),()=>this.openItem(item));
   entry.title=d.groups[item[2]];
   const sub=document.createElement('small');
   sub.textContent=item[4]>1?item[4]+' 株':u.t.toLocaleString()+' 面';
   entry.append(sub);
   return entry
  })
 }
 thumbs(rows){
  const d=this.model,body=$('lib-gallery'),list=$('lib-results');
  body.hidden=false;list.hidden=true;list.replaceChildren();
  const groups=new Map();
  for(const row of rows){
   const id=row[0],hit=groups.get(id);
   if(hit)hit.n++;else groups.set(id,{row,n:1})
  }
  const cards=[...groups.entries()].sort((a,b)=>(featuredRank.get(a[0])??Infinity)-(featuredRank.get(b[0])??Infinity));
  libraryPages(body,cards,24,([id,piece])=>{
   const row=piece.row,entry=button('',()=>this.openItem(row));
   entry.className='thumb-card';entry.title=byName(d.names[row[1]]);
   entry.dataset.mesh=String(id);const fig=document.createElement('span');fig.className='thumb-fig';
   const img=document.createElement('img');
   img.src='./detail/thumbs/'+id+'.webp';img.alt='';img.loading='lazy';img.decoding='async';img.width=240;img.height=180;
   img.onerror=()=>{img.remove();entry.classList.add('no-thumb')};
   fig.append(img);
   const label=document.createElement('span');label.className='thumb-name';label.textContent=byName(d.names[row[1]]).replace(/^12 /,'');
   entry.append(fig,label);
   if(piece.n>1){const more=document.createElement('small');more.textContent='同类 '+piece.n+' 项';entry.append(more)}
   return entry
  })
 }
}
