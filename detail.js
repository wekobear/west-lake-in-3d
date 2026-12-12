import {binary} from './net.js';
import {closeups} from './focus.js';
import {skylight} from './sky.js';
import {grove} from './grove.js';
import {forest} from './stands.js';
import * as T from 'three';
import {LakeReflection} from './water.js';
const $=id=>document.getElementById(id);
const order={
 duan:[['home','断桥全貌'],['258','贴水看拱'],['390','白堤柳影'],['455','白堤系舟'],['100','北岸远望'],['A5','桥铭近景'],['A2','侧岸'],['A3','反看桥头'],['A4','桥北回望'],['B2','堤岸'],['B3','桃柳'],['B4','船篷'],['B5','长椅'],['B6','临水石岸']],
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
const fetchOne=async(url,kind)=>{if(kind==='arrayBuffer')return binary('./detail/'+url);let r=await fetch('./detail/'+url);if(!r.ok)throw Error('读取失败 '+url);return r[kind]()};
function nearCamera(id){return id==='390'||id==='455'||id.startsWith('B')}
// GPU buffers reference the original GLB channels, keeping the same seams, indices and material groups.
function unpack(ab,banks){
 const b=new DataView(ab);if(b.getUint32(0,true)!==0x46546c67||b.getUint32(8,true)!==ab.byteLength)throw Error('GLB header');
 const n=b.getUint32(12,true),desc=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,20,n)));
 const read=(id)=>{let a=desc.accessors[id],v=desc.bufferViews[a.bufferView],k=({VEC3:3,VEC2:2,SCALAR:1})[a.type];
  let A=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array,5120:Int8Array})[a.componentType];
  let stride=v.byteStride/A.BYTES_PER_ELEMENT||k;
  let x=new A(ab,n+28+(v.byteOffset||0)+(a.byteOffset||0),stride*a.count);
  return stride===k?new T.BufferAttribute(x,k,!!a.normalized):new T.InterleavedBufferAttribute(new T.InterleavedBuffer(x,stride),k,0,!!a.normalized)
 };
 const out=new Map();
 for(const node of desc.nodes){
  let shapes=desc.meshes[node.mesh].primitives.map(pr=>{
   let geo=new T.BufferGeometry();geo.setAttribute('position',read(pr.attributes.POSITION));
   geo.setAttribute('normal',read(pr.attributes.NORMAL));geo.setIndex(read(pr.indices));
   if(pr.attributes.TEXCOORD_0!==undefined)geo.setAttribute('uv',read(pr.attributes.TEXCOORD_0));
   geo.computeBoundingSphere();
   return [geo,banks.material(desc.materials[pr.material],desc)]
  });out.set(node.extras.sourceId,shapes)
 }
 return out
}
function button(text,act){const b=document.createElement('button');b.textContent=text;b.type='button';b.addEventListener('click',act);return b}
const partNames={
 duan_core:'断桥 · 桥体',duan_wall_stain:'断桥 · 墙面水痕',duan_wall_ochre:'断桥 · 赭色石砌',duan_wall_grey:'断桥 · 灰色石砌',duan_wall_pink:'断桥 · 浅红石砌',duan_wall_tan:'断桥 · 棕褐石砌',duan_coping:'断桥 · 压顶石',duan_ring:'断桥 · 拱券',duan_parapet:'断桥 · 栏板',duan_lamps:'断桥 · 桥灯',duan_posts:'断桥 · 栏柱',duan_sills:'断桥 · 下槛',duan_light_track:'断桥 · 灯槽',duan_bridge_toe:'断桥 · 桥脚',
 ping_platform_deck:'平湖秋月 · 平台铺面',ping_platform_base:'平湖秋月 · 平台基座',ping_platform_base_wet:'平湖秋月 · 基座水线',ping_platform_rail_stone:'平湖秋月 · 平台石栏',ping_yushulou_plinth:'御书楼 · 台基',ping_yushulou_walls:'御书楼 · 墙身',ping_yushulou_columns:'御书楼 · 立柱',ping_yushulou_wood:'御书楼 · 木构',ping_yushulou_roof_lower:'御书楼 · 下檐',ping_yushulou_roof_upper:'御书楼 · 上檐',ping_yuebo_plinth:'月波亭 · 台基',ping_yuebo_frame:'月波亭 · 梁架',ping_yuebo_roof:'月波亭 · 屋顶',
 ping_beiting_plinth:'碑亭 · 台基',ping_beiting_frame:'碑亭 · 梁架',ping_beiting_roof:'碑亭 · 屋顶',ping_beiting_ridges:'碑亭 · 屋脊',ping_beiting_stele:'碑亭 · 石碑',ping_bridges_deck:'平湖秋月 · 桥面',ping_bridges_piers:'平湖秋月 · 桥墩',ping_bridges_steps:'平湖秋月 · 桥阶',ping_iron_rails:'平湖秋月 · 铁栏杆',ping_d16_yushulou_lattice:'御书楼 · 格扇',ping_d16_yushulou_eave:'御书楼 · 檐口'
};
function byName(n){return n.replace(/\b(?:ping|duan)_\w+/g,key=>partNames[key]||key).replace(/^willow /,'垂柳 ').replace(/_/g,' ').replace(/^12 /,'')}
function layerName(s){return s.replace(/^[0-9]+[a-z]*\s*/,'').split('|')[0].trim()}
function repairTinyNormals(g,id){
 if(![48,49,50,51,52,54,227,346,364,419].includes(id))return;
 const pos=g.attributes.position,n=g.attributes.normal,idx=g.index.array;
 const bad=new Map();let normalized=0,derived=0,isolated=0;
 for(let i=0;i<n.count;i++){
  const x=n.getX(i),y=n.getY(i),z=n.getZ(i),l2=x*x+y*y+z*z;
  if(Math.abs(l2-1)<=.021)continue;
  if(l2===0){bad.set(i,{area:0});continue;}
  const v=1/Math.sqrt(l2);n.setXYZ(i,x*v,y*v,z*v);normalized++;
 }
 if(bad.size){
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<idx.length;i+=3){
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
function releaseGroup(ob){ob.traverse(q=>{if(q.isInstancedMesh)q.dispose()});ob.removeFromParent()}
export class InteractiveLake{
 constructor(g){
  this.g=g;this.files=new Map();this.pending=new Map();this.textures=new Map();this.mats=new Map();this.ticket=0;this.active=null;this.mirror=null;
  g.closeup=key=>this.enter(String(key));
  $('lens').onchange=e=>this.enter(e.target.value);
  $('walk-in').onclick=()=>{history.replaceState(null,'','#models');$('entrance').showModal()};
  $('entrance').onclose=()=>{if(location.hash==='#models')this.remember()};
  $('all-models').onclick=()=>{$('entrance').close();this.library(true)};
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
  $('together').onclick=()=>this.enter(this.lastLens||'home');
  $('models').onclick=()=>this.library();
  $('expand').onclick=()=>this.full(!document.body.classList.contains('fullmodel'));
  $('search').oninput=$('collection').onchange=()=>this.results();
  $('library').onclick=e=>{if(e.target===$('library'))$('library').close()};
  $('library').onclose=()=>{if(location.hash==='#catalog')this.remember();if(g.view)g.view.dirty=true};
  this.libMode='thumbs';
  $('lib-thumbs').onclick=()=>{this.setMode('thumbs');if($('library').open&&this.model)this.results()};
  $('lib-objects').onclick=()=>{this.setMode('objects');if($('library').open&&this.model)this.results()};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&document.body.classList.contains('fullmodel')&&!document.querySelector('dialog[open]')){
      e.preventDefault();e.stopPropagation();this.full(false)
    }
  },true);
 }
 full(flag){
  document.body.classList.toggle('fullmodel',flag);
  $('expand').setAttribute('aria-pressed',String(flag));$('expand').textContent=flag?'收起':'展开';
  $('expand').setAttribute('aria-label',flag?'收起三维画面':'展开三维画面');
  this.g.view?.resize?.();this.applyLens()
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
 material(q,desc){
  const name=q.extras.originalMaterial;
  if(this.mats.has(name))return this.mats.get(name);
  const p=q.pbrMetallicRoughness;let color=new T.Color(...p.baseColorFactor.slice(0,3));
  const gain=this.model.gain[name];if(gain)color.multiply(new T.Color(...gain));
  const alpha=p.baseColorFactor[3];
  const mat=new T.MeshStandardMaterial({color,side:T.DoubleSide,metalness:p.metallicFactor,roughness:p.roughnessFactor,transparent:alpha<1,depthWrite:alpha>=1,opacity:alpha});
  mat.name=name;
  if(p.baseColorTexture){
    const uri=desc.images[desc.textures[p.baseColorTexture.index].source].uri;
    if(!this.textures.has(uri)){
     const texture=new T.TextureLoader().load('./detail/'+uri,()=>{if(this.textureError===uri)this.textureError=null;if(this.g.view)this.g.view.dirty=true},undefined,err=>{this.textureError=uri;console.warn('贴图无法加载',uri,err);this.textures.delete(uri);this.mats.delete(name)});
     texture.flipY=false;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
     this.textures.set(uri,texture)
    }
    mat.map=this.textures.get(uri);
    if(!/展陈|纸本|玻璃|叶|绢/.test(name)){mat.bumpMap=mat.map;mat.bumpScale=/石|岩|砖|桥|苔/.test(name)?.008:.002}
  }
  if(/树叶|· 叶|林色|柳叶|冠色|春叶/.test(name)){
   mat.emissive=new T.Color(.006,.012,.004);
   if(mat.map)mat.color.multiply(new T.Color(1.04,1.1,.79))
  }
  this.mats.set(name,mat);return mat
 }
 async page(name){
   if(this.files.has(name))return this.files.get(name);
   if(!this.pending.has(name)){
    let p=fetchOne(name,'arrayBuffer').then(bytes=>{
      const page=unpack(bytes,this);
      for(const [id,parts] of page)for(const [geometry] of parts)repairTinyNormals(geometry,id);
      this.files.set(name,page);return page
    }).finally(()=>this.pending.delete(name));
    this.pending.set(name,p)
   }
   return this.pending.get(name)
 }
 trim(keep=new Set()){
  for(let [s,p] of this.files)if(!keep.has(s)){
   for(const pieces of p.values())for(const [g] of pieces)g.dispose();this.files.delete(s)
  }
 }
 sync(){
  let g=this.g,show=g.mode==='three'&&g.spot&&g.route==null;
  $('walk-in').hidden=g.mode!=='three'||!!g.spot;
  $('near').replaceChildren();$('lens-bar').hidden=!show;
  if(g.spot&&g.mode==='three'){
   const list=order[g.spot];$('lens').replaceChildren(...list.map(([key,title])=>new Option(title,key)));
   for(const [key,title] of list.slice(0,4)){
    let b=button(title,()=>{
     if(g.route!=null){g.go(g.spot)}
     this.enter(key);
    });b.dataset.cam=key;$('near').append(b)
   }
  }
  if(show)this.enter('home')
 }
 restore(){
  const state=this.active;if(!state)return;
  for(let [m,flag] of state.old)m.visible=flag;
  releaseGroup(state.root);
  const v=state.v;
  if(this.mirror){this.mirror.dispose();this.mirror=null}
  v.scene.background=state.bg;v.scene.fog=state.fog;
  if(state.lamps)for(const [m,intensity]of state.lamps)m.intensity=intensity;
  if(state.sun){state.sun.castShadow=false;state.sun.position.copy(state.sunPos);state.sun.target=state.oldT;state.sun.intensity=state.intensity}
  v.renderer.shadowMap.enabled=false;v.dirty=true;this.active=null
 }
 clear(){
  ++this.ticket;this.restore();this.trim();
  document.body.classList.remove('solo');
  this.size=0;this.lastLens=null;
  $('show-still').textContent='看渲染';
  const v=this.g.view;if(v?.camera){if(this.originalFar)v.camera.far=this.originalFar;v.camera.near=2;v.camera.fov=46;v.camera.updateProjectionMatrix();v.controls.minDistance=42;v.controls.maxDistance=Math.max(9000,v.radius*3.4);v.controls.maxPolarAngle=1.42;v.dirty=true}
  if(document.body.classList.contains('fullmodel'))this.full(false);
  $('lens-bar').hidden=true;this.key=null;this.ready=false
 }
 applyLens(){
  let v=this.g.view;if(!v?.camera||!this.model||!this.key)return;
  const c=this.model.cameras[this.key];
  v.camera.fov=c?Math.min(86,2*Math.atan(Math.tan(c[2]*Math.PI/360)/Math.max(.72,v.camera.aspect))*180/Math.PI):46;
  if(this.key==='F5')v.camera.fov=mobile()?38:23;
  if(this.key==='F6')v.camera.fov=mobile()?46:27;
  if(this.key==='F7')v.camera.fov=Math.max(v.camera.fov,mobile()?73:57);
  if(this.key==='item')this.fitSingle();
  v.camera.updateProjectionMatrix();v.dirty=true
 }
 hasStill(key){return ['G1','G2','G3','G4','258','455','560','100','760','1100','1330','390','948','A3','A5','B5','C6','D3','E3','E7','F2','F7'].includes(key)}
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
 async enter(key,item=null,instance=0,wide=false){
  const g=this.g,v=g.view;if(!v?.camera||g.mode!=='three'||!g.spot||g.route!=null)return;
  let serial=++this.ticket;this.ready=false;this.key=key;
  $('lens-bar').hidden=false;$('load-state').textContent='正在载入精细模型…';
  for(let b of $('near').children)b.setAttribute('aria-pressed',String(b.dataset.cam===key));
  $('lens').querySelector('option[value="item"]')?.remove();
  if(item){const op=new Option('单件展示','item');op.disabled=true;$('lens').add(op,0)}
  $('lens').value=key;
  $('still-inline').hidden=!this.hasStill(key);
  if(!item)this.lastLens=key;
  document.body.classList.toggle('solo',!!item);
  const local=item&&closeups[item[0]];
  const switcher=$('part-size');
  switcher.hidden=!local;
  switcher.textContent=wide?'局部':'全件';
  switcher.setAttribute('aria-label',wide?'放大局部细节':'查看完整构件');
  switcher.onclick=local?()=>this.enter('item',item,instance,!wide):null;
  $('show-still').textContent=!item&&this.hasStill(key)?'同机位渲染':'看渲染';
  this.remember(item?'mesh-'+item[1]:key);
  try{
   await this.init();
   if(serial!==this.ticket)return;
   const d=this.model,spot=g.spot;
   if(!this.originalFar)this.originalFar=v.camera.far;
   v.camera.far=this.originalFar;this.size=0;
   v.controls.maxDistance=Math.max(9000,v.radius*3.4);
   v.controls.minDistance=.22;v.controls.maxPolarAngle=Math.PI*.69;v.camera.near=.048;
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
    v.focusSpot(spot,true);
    a=v.camera.position.clone();b=v.controls.target.clone();
    if(v.tween){v.camera.position.copy(v.tween.fromPos);v.controls.target.copy(v.tween.fromTgt)}
    else v.tweenCamera(a,b,650)
   }else{
    const c=d.cameras[key];if(!c)return;
    a=new T.Vector3(...c[0]);b=a.clone().addScaledVector(new T.Vector3(...c[1]),c[3]);
    // The first survey cameras at these positions hit a tree and a nearby wall.
    // Keep the recorded Blender locators untouched, fly above the F5 locator and
    // move F6 lakeward. Both look at the tower in the same coordinates.
    if(key==='F5'){a.y+=39;b.set(482.67,48,1232)}
    if(key==='F6'){a.add(new T.Vector3(-432,1,-408));b.set(482.67,41,1232)}
    v.tween=null;v.camera.position.copy(a);v.controls.target.copy(b)
   }
   const plan=this.plan(focus,key,a,b,item,instance),keep=new Set([...plan].map(([id])=>d.src[id].file));
   this.restore();this.trim(keep);
   const names=new Set(),node=new T.Group(),wait=Array.from(keep);
   const skip=new Set([...plan.values()].flat());
   const trees=item?new T.Group():grove(d,this.transforms,skip,a,b);
   const hills=item?new T.Group():forest(d,this.transforms,skip,a,b);
   node.name='R47 · 三维实景层';
   let done=0;
   const step=async()=>{while(wait.length&&serial===this.ticket){
    const pageName=wait.shift();await this.page(pageName);
    if(serial!==this.ticket)return;
    $('load-state').textContent='精细模型　'+(++done)+' / '+keep.size
   }};
   const [ridge,plants]=await Promise.all([hills,trees,step(),step(),step()]);
   if(serial!==this.ticket){releaseGroup(ridge);releaseGroup(plants);return}
   node.add(plants,ridge);
   if(serial!==this.ticket)return;
   let total=0,placed=0;
   for(let [id,indices] of plan){
    const rec=d.src[id];const meshes=this.files.get(rec.file).get(+id);
    for(const [geom,mat] of meshes){
     let o;
     if(indices.length===1){
      o=new T.Mesh(geom,mat);o.matrix.fromArray(this.transforms,indices[0]*16);o.matrixAutoUpdate=false
     }else{
      o=new T.InstancedMesh(geom,mat,indices.length);
      indices.forEach((idx,j)=>o.setMatrixAt(j,M.fromArray(this.transforms,idx*16)));o.computeBoundingSphere()
     }
     o.castShadow=!mat.transparent;o.receiveShadow=true;o.name=rec.n;o.userData.original=id;
     node.add(o)
    }
    for(const j of this.planNames.get(id))names.add(d.names[j]);
    total+=rec.t*indices.length;placed+=indices.length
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
   v.scene.add(node);node.updateMatrixWorld(true);
   this.active={v,root:node,old,placed,total,plan,names,bg:v.scene.background,fog:v.scene.fog};
   this.light(v,a,b,key,water);
   if(item){v.scene.background=new T.Color(0xe4dfd3);v.scene.fog=null}
   this.trim(keep);this.ready=true;v.dirty=true;
   $('load-state').textContent=item?((local&&!wide?'局部 · ':'')+byName(d.names[item[1]])):'精细三维　·　拖动旋转，缩放看细部';
   $('load-state').title=placed+' 次放置，'+total.toLocaleString()+' 个三角面';
   this.lastError=null
  }catch(err){if(serial===this.ticket){this.lastError=String(err);console.error(err);$('load-state').textContent='精细模型未载入，点机位重试';this.restore()}}
 }
 plan(spot,key,cam,aim,item,instance){
  const d=this.model;this.planNames=new Map();const out=new Map();let triangles=0;
  const add=([id,j,col,at,n],index=0)=>{
   if(!out.has(id)){out.set(id,[]);this.planNames.set(id,new Set())}
   if(!out.get(id).includes(at+index)){
    out.get(id).push(at+index);this.planNames.get(id).add(j);triangles+=d.src[id].t
   }
  };
  if(item){add(item,instance);return out}
  const primary=layers[spot],near=[];
  const internal=key.startsWith('G')||key==='C6';
  for(const row of d.items){
    const [id,j,col,at,n,x,y,z]=row,u=d.src[id],group=d.groups[col],name=d.names[j];
    if(primary.includes(u.layer)&&!(spot==='boat'&&u.layer==='03'&&!name.startsWith('白堤'))){
     add(row);continue
    }
    if((key==='F5'||key==='F6')&&id===0){add(row);continue}
    if(id===1||id===3||id===4||group.startsWith('02m ')||group.startsWith('02g ')){add(row);continue}
    if(spot==='su'&&(id===33||((key==='E5'||key==='E6'||key==='E3')&&(id===0||id>=431&&id<=445)))){add(row);continue}
    if(spot==='boat'&&((id>=211&&id<=229)||(id>=289&&id<=291))){add(row);continue}
    if(u.layer==='land'||u.layer==='03')continue;
    if(spot==='ping'&&[178,179,180,181,182].includes(id)){add(row);continue}
    if(spot==='ping'&&internal&&(group.startsWith('02n')||name.startsWith('孤山路 · '))){add(row);continue}
    if(spot==='ping'&&!internal&&[157,158].includes(id)){add(row);continue}
    if(spot==='boat'&&((key==='390'&&[155,156].includes(id))||(key==='455'&&[153,154].includes(id)))){add(row);continue}
    if(spot==='su'&&group.startsWith('11g')){add(row);continue}
    const radius=spot==='lei'?100:spot==='san'?58:spot==='ping'?37:spot==='duan'?52:41;
    if(n>1){ // do not expand out-of-range forest stands into thousands of draw calls
     if(Math.hypot(x-aim.x,z-aim.z)>radius+220)continue;
     for(let k=0;k<n;k++){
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
  const limit=spot==='boat'?triangles+450000:spot==='ping'?Math.max(triangles+360000,2250000):spot==='lei'?1760000:2140000;
  const files=new Set([...out.keys()].map(i=>d.src[i].file));
  let sum=0;
  for(const [distance,row,k] of near){
   const u=d.src[row[0]],unseen=!files.has(u.file);
   if(u.t+triangles>limit||unseen&&sum+d.files[u.file][0]>53000000)continue;
   add(row,k);if(unseen){files.add(u.file);sum+=d.files[u.file][0]}
  }
  return out
 }
 light(v,a,b,key,water){
  const state=this.active;let interior=key.startsWith('G');
  v.scene.background=new T.Color(0xb1c7d6);
  v.scene.fog=new T.FogExp2(0xbccdd0,interior?.0021:.00072);
  const sun=v.scene.children.find(o=>o.isDirectionalLight);
  const lit=this.g.spot,edge=key==='item';
  if(!edge)state.root.add(skylight(lit));
  state.lamps=new Map();
  for(const lamp of v.scene.children)if((lamp.isHemisphereLight||lamp.isDirectionalLight)&&lamp!==sun){
   state.lamps.set(lamp,lamp.intensity);
   lamp.intensity=lamp.isHemisphereLight?(interior?.46:lit==='san'?1.5:edge?1.34:1.04):interior?.13:.38
  }
  if(sun){
   state.sun=sun;state.sunPos=sun.position.clone();state.oldT=sun.target;state.intensity=sun.intensity;
   let center=b.clone();
   if(this.g.spot==='lei'&&key!=='item'&&(!key.startsWith('F')||key==='F5'||key==='F6'))center.set(482.67,55,1232);
   let pivot=new T.Object3D();pivot.position.copy(center);state.root.add(pivot);
   sun.target=pivot;
   const extent=key==='item'?Math.max(.04,this.size*1.15):interior?15:this.g.spot==='lei'?90:Math.min(72,Math.max(18,b.distanceTo(a)*.61));
   const sunDir=edge?[1,.88,.56]:lit==='san'?[-.23,.92,-1]:lit==='lei'?[.86,.71,.91]:lit==='ping'?[.56,.82,1]:lit==='su'?[-.4,.65,1]:[1,.88,.37];
   sun.position.copy(center).add(new T.Vector3(...sunDir).normalize().multiplyScalar(3.2*extent));
   sun.intensity=interior?1.65:lit==='san'&&!edge?3.15:lit==='lei'?2.75:2.48;sun.castShadow=true;
   Object.assign(sun.shadow.camera,{left:-extent,right:extent,bottom:-extent,top:extent,near:Math.min(.1,extent*.1),far:extent*8});
   sun.shadow.camera.updateProjectionMatrix();
   sun.shadow.mapSize.setScalar(mobile()?1024:2048);sun.shadow.normalBias=extent*.00028;sun.shadow.bias=-.00017;
   v.renderer.shadowMap.enabled=true;v.renderer.shadowMap.type=T.PCFSoftShadowMap;
   v.renderer.shadowMap.autoUpdate=false;v.renderer.shadowMap.needsUpdate=true;
  }
  if(interior){
   if(key==='G4'){
    const glow=new T.PointLight(0xffe7c6,15,7.5,1.8);
    glow.position.copy(a).add(new T.Vector3(.18,.76,.55));state.root.add(glow)
    const windowLight=new T.DirectionalLight(0xffe6c7,1.22);windowLight.position.set(.87,.1,.72);state.root.add(windowLight)
   }
   const lamp=new T.PointLight(0xffd7a8,.92,7,2);
   if(key==='G1'||key==='G3'){
    const skyBounce=new T.PointLight(0xe1efff,32,8.85,1.8);
    skyBounce.position.copy(a).addScaledVector(b.clone().sub(a).normalize(),14.8);skyBounce.position.y=5.8;
    state.root.add(skyBounce)
   }
   lamp.position.set(-22.2,4.2,-875.45);state.root.add(lamp)
  }
  if(lit==='san'&&!edge){
   const bounce=new T.DirectionalLight(0xbacdd1,.34);
   bounce.position.set(-.57,-.46,-1);state.root.add(bounce)
  }
  if(key==='258'||key==='100'||key==='A5'){
   const under=new T.DirectionalLight(0xb1d9dc,.64);
   under.position.set(.96,-1,.17);state.root.add(under)
  }
  if(water&&water.visible&&key!=='item')this.mirror=new LakeReflection(v,water);
 }
 before(v){if(this.active&&this.active.v===v)this.mirror?.update()}
 async library(all=false){
  await this.init();$('search').value='';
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
  if(large||mobile())this.full(true);
  this.enter('item',item)
 }
 objects(rows){
  const d=this.model,body=$('lib-results');
  $('lib-gallery').hidden=true;$('lib-gallery').replaceChildren();
  body.hidden=false;body.replaceChildren();
  let start=0;
  const page=()=>{
   const stop=Math.min(rows.length,start+70);let frag=document.createDocumentFragment();
   for(;start<stop;start++){
    let item=rows[start],u=d.src[item[0]],entry=button(byName(d.names[item[1]]),()=>this.openItem(item));
    entry.title=d.groups[item[2]];let sub=document.createElement('small');sub.textContent=item[4]>1?item[4]+' 株':u.t.toLocaleString()+' 面';entry.append(sub);frag.append(entry)
   }
   if(start<rows.length){let next=button('继续显示',()=>{next.remove();page()});frag.append(next)}
   if(!rows.length)frag.append('当前范围没有匹配项，试试「全部区域」。');
   body.append(frag)
  };
  page();body.scrollTop=0
 }
 thumbs(rows){
  const d=this.model,body=$('lib-gallery'),list=$('lib-results');
  body.hidden=false;body.replaceChildren();list.hidden=true;list.replaceChildren();
  const groups=new Map();
  for(const row of rows){
   const id=row[0],hit=groups.get(id);
   if(hit)hit.n++;else groups.set(id,{row,n:1})
  }
  const cards=[...groups.entries()].sort((a,b)=>(featuredRank.get(a[0])??Infinity)-(featuredRank.get(b[0])??Infinity));
  let start=0;
  const page=()=>{
   const stop=Math.min(cards.length,start+24);let frag=document.createDocumentFragment();
   for(;start<stop;start++){
    const [id,piece]=cards[start],row=piece.row,entry=button('',()=>this.openItem(row));
    entry.className='thumb-card';entry.title=byName(d.names[row[1]]);
    entry.dataset.mesh=String(id);const fig=document.createElement('span');fig.className='thumb-fig';
    const img=document.createElement('img');
    img.src='./detail/thumbs/'+id+'.webp';img.alt='';img.loading='lazy';img.decoding='async';img.width=240;img.height=180;
    img.onerror=()=>{img.remove();entry.classList.add('no-thumb')};
    fig.append(img);
    const label=document.createElement('span');label.className='thumb-name';label.textContent=byName(d.names[row[1]]).replace(/^12 /,'');
    entry.append(fig,label);
    if(piece.n>1){const more=document.createElement('small');more.textContent='同类 '+piece.n+' 项';entry.append(more)}
    frag.append(entry)
   }
   if(start<cards.length){const next=button('继续显示',()=>{next.remove();page()});next.className='lib-more';frag.append(next)}
   if(!cards.length){const none=document.createElement('span');none.className='lib-empty';none.textContent='当前范围没有匹配项，试试「全部区域」。';frag.append(none)}
   body.append(frag)
  };
  page();body.scrollTop=0
 }
}
