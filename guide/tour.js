import {Vector3, MathUtils} from 'three';

const $=id=>document.getElementById(id);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const svgNS='http://www.w3.org/2000/svg';
const pose=(eye,target)=>[new Vector3(...eye),new Vector3(...target)];
const categories=['全部','五景','桥梁','亭台','码头','十条游线'];
const scenes=[
 // Seconds after arrival, location, lens, caption, orbit radians, optional eye/aim override
 [6,null,null,'西湖全景',-.26],
 [8,'lei','home','雷峰夕照',-.93,pose([574,108,1390],[482.67,55,1232])],
 [6,'san','760','三潭印月',.36],
 [5,'su','E4','映波桥',.35],
 [7,null,null,'苏堤六桥',0,pose([-191,383,1740],[-380,0,862])],
 [6,'ping','560','平湖秋月',-.25],
 [6,'duan','258','断桥残雪',.16],
 [5,'duan','390','白堤柳影',-.095],
 [4,null,null,'湖山归望',.18]
];

function index(g){
 const {bridges,spots,towers,routes}=g.data;
 const entries=Object.entries(spots).map(([id,xy])=>({
  name:g.spotName(id),cat:1,id,xy:id==='san'?towers[2]:xy
 }));
 const above=(id,name,cat,[x,y],key='home')=>({
  id,name,cat,xy:[x,y],key,pose:pose([x+68,84,-y+92],[x,2,-y])
 });
 for(const [name,x,y] of bridges){
  if(name==='断桥'||name==='映波桥'){
   const north=name==='断桥';
   entries.push({id:north?'duan':'su',name,cat:2,xy:[x,y],key:north?'258':'1100'});
  }else entries.push(above(name==='锦带桥'?'duan':'su',name,2,[x,y]));
 }
 entries.push({id:'ping',name:'御书楼 · 临湖露台',cat:3,xy:spots.ping,key:'560'},
  above('su','苏堤春晓御碑亭（示意）',3,routes.su[0].at(-1)),
  above('san','小瀛洲 · 亭台远眺',3,spots.san));
 for(const [id,paths] of Object.entries(routes)){
  paths.forEach((line,route)=>{
   const r=g.facts[id].routes[route];
   if(r.mode==='boat')entries.push(above(id,r.stops[0]+'（示意）',4,line[0]));
   entries.push({id,route,cat:5,name:r.name,line,xy:line[0],keywords:r.stops.join(' ')});
  });
 }
 return entries;
}

function chart(g,go){
 const entries=index(g),dialog=$('atlas'),list=$('map-list');
 const svg=$('lake-map').querySelector('svg');
 let filter=0;
 const line=xy=>'M'+xy.map(([x,y])=>x+','+(-y)).join('L');
 function path(type,d){
  const el=document.createElementNS(svgNS,'path');
  el.setAttribute('class',type);el.setAttribute('d',d);svg.append(el);
  return el;
 }
 for(const rings of g.data.water)path('lake',rings.map(r=>line(r)+'Z').join(''));
 for(const xy of [g.data.su,g.data.bai])path('causeway',line(xy));
 const overlay=path('trace','');
 const marker=document.createElementNS(svgNS,'circle');
 marker.setAttribute('r',57);svg.append(marker);
 function preview(entry){
  const [x,y]=entry.xy;
  marker.setAttribute('cx',x);marker.setAttribute('cy',-y);
  overlay.setAttribute('d',entry.line?line(entry.line):'');
  $('map-caption').textContent=entry.name;
  for(const row of list.children)row.classList.toggle('chosen',row.entry===entry);
 }
 function button(entry){
  const b=document.createElement('button');
  b.entry=entry;
  b.onpointerenter=b.onfocus=()=>preview(entry);
  b.onclick=()=>{dialog.close();go(entry)};
  return b;
 }
 function render(){
  const query=$('query').value.trim().toLowerCase();
  const results=entries.filter(e=>(!filter||filter===e.cat)&&
   [e.name,e.keywords,g.spotName(e.id),categories[e.cat]].join(' ').toLowerCase().includes(query));
  list.replaceChildren();$('marks').replaceChildren();
  const positions=[];
  for(const entry of results){
   const b=button(entry),text=document.createElement('strong'),type=document.createElement('small');
   text.textContent=entry.name;type.textContent=entry.cat===5?'游线':categories[entry.cat];
   b.append(type,text);list.append(b);
   // Keep only non-overlapping touch targets. Every row also lights its exact point.
   const [x,y]=entry.xy,u=(x+2550)/4890,v=(2430-y)/4640;
   const {clientWidth:w,clientHeight:h}=$('lake-map');
   if(positions.some(([a,b])=>Math.abs(a-u)*w<45&&Math.abs(b-v)*h<45))continue;
   positions.push([u,v]);
   const pin=button(entry);
   pin.style.left=u*100+'%';pin.style.top=v*100+'%';
   pin.setAttribute('aria-label','地图 · '+entry.name);
   pin.title=entry.name;
   $('marks').append(pin);
  }
  marker.style.display=results.length?'':'none';
  if(results.length)preview(results[0]);
  else{list.textContent='未找到匹配地点';overlay.setAttribute('d','');$('map-caption').textContent=''}
  list.scrollTop=0;
  [...$('categories').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===filter)));
 }
 categories.forEach((label,i)=>{
  const b=document.createElement('button');b.textContent=label;
  b.onclick=()=>{filter=i;render()};
  $('categories').append(b);
 });
 $('query').oninput=render;
 $('query').onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing)return;
  // close() restores focus before Enter's default activation runs.
  e.preventDefault();e.stopPropagation();
  if(!e.repeat)list.querySelector('button')?.click();
 };
 $('map-open').onclick=()=>{
  g.assets.followCtl?.stop(false);
  filter=0;$('query').value='';dialog.showModal();render();$('map-close').focus();
 };
 dialog.onclick=e=>{if(e.target===dialog)dialog.close()};
 dialog.onclose=()=>{$('map-open').focus({preventScroll:true});g.view.dirty=true};
}

export class Excursion{
 constructor(g){
  this.g=g;
  chart(g,e=>this.visit(e));
  $('map-back').onclick=()=>this.back();
  $('north3d').onclick=()=>{
   const v=g.view,c=v.controls;
   const offset=v.camera.position.clone().sub(c.target);
   offset.z=Math.hypot(offset.x,offset.z);offset.x=0;
   if(g.assets.stopLook)v.tweenCamera(v.camera.position,v.camera.position.clone().sub(offset),970);
   else v.tweenCamera(offset.add(c.target),c.target,970);
   v.tween.drift.set(0,0,0);
  };
  $('bird').onclick=()=>{
   g.go('overview');
   const v=g.view;
   v.tweenCamera(new Vector3(-135,Math.max(5950,5390/v.camera.aspect),405),v.center);
   v.controls.maxDistance=Math.max(v.controls.maxDistance,v.tween.toPos.y+500);
  };
  $('orbit').onclick=()=>{
   g.go('overview');
   g.view.tweenCamera(...pose([-2320,705,1710],[170,0,-210]),2350);
  };
  $('shore').onclick=()=>g.go('duan',false,{key:'258'});
  const quality=()=>{
   $('quality').textContent=g.high?'高清':'标准';
   $('quality').title='画质 · '+(g.high?'高画质':'标准');
   $('quality').setAttribute('aria-label','切换画质，当前'+(g.high?'高画质':'标准'));
  };
  quality();
  $('quality').onclick=()=>{
   g.high=!g.high;quality();
   const v=g.view;
   v.renderer.setPixelRatio(Math.min(devicePixelRatio,g.high?2:1.35));
   v.resize();
  };
  $('cruise').onclick=()=>this.playing?this.stop():this.start();
  $('land').onclick=()=>this.stop();
  const takeOver=e=>{
   if(!this.playing||e.target.closest?.('#cruise,#land'))return;
   this.stop();
  };
  window.addEventListener('pointerdown',takeOver,true);
  window.addEventListener('wheel',takeOver,{capture:true,passive:true});
  window.addEventListener('click',takeOver,true);
  window.addEventListener('keydown',e=>{
   if(!this.playing)return;
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();this.stop();return}
   if(/^(Arrow|[0-5fF])/.test(e.key))this.stop();
  },true);
  window.addEventListener('hashchange',()=>{
   if(!this.playing)return;
   const link=location.href;
   this.stop();
   // Keep the incoming deep link for the guide's hashchange handler.
   if(location.href!==link)history.replaceState(null,'',link);
  });
 }
 visit(entry){
  const g=this.g,v=g.view;
  this.saved={id:g.spot||'overview',route:g.route,key:g.assets.key,
   pose:[v.camera.position.clone(),v.controls.target.clone()],zoom:v.camera.zoom,
   folded:$('panel').classList.contains('folded'),full:document.body.classList.contains('fullmodel'),
   scroll:$('panel-body').scrollTop};
  $('map-back').hidden=false;
  g.go(entry.id,false,entry);
  if(entry.route!=null)g.selectRoute(entry.route);
 }
 back(){
  const g=this.g,s=this.saved;
  if(!s)return;
  this.saved=null;$('map-back').hidden=true;
  g.go(s.id,false,s);
  if(s.route!=null)g.selectRoute(s.route);
  if(s.id!=='overview'){
   g.fold(s.folded);$('panel-body').scrollTop=s.scroll;
   if(s.full)g.assets.full(true);
  }
  const v=g.view;
  v.camera.zoom=s.zoom;v.camera.updateProjectionMatrix();
  if(s.route!=null||s.id==='overview'){
   v.controls.maxDistance=Math.max(v.controls.maxDistance,s.pose[0].distanceTo(s.pose[1])+1);
   v.tweenCamera(...s.pose);
  }
  $('map-open').focus({preventScroll:true});
 }
 start(){
  this.timeline=[];this.playing=true;
  document.body.classList.add('cruising');
  $('cruise').setAttribute('aria-pressed','true');
  $('chapter').hidden=false;
  this.begin(0);
 }
 begin(i){
  this.index=i;this.arrived=null;
  const [,id,key,caption,,custom]=scenes[i];
  const stage=this.g.assets.staged;
  if(stage&&key===stage.key&&id===stage.spot)stage.timing.chapterSwitch=performance.now();
  const el=$('chapter');
  el.querySelector('small').textContent=String(i+1).padStart(2,'0')+' / 09';
  el.querySelector('strong').textContent=caption;
  if(!reduced.matches)el.querySelector('strong').animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:650});
  this.g.go(id||'overview',false,{key,pose:custom,duration:3450});
  if(id)this.g.assets.full(true);
  else{
   if(custom)this.g.view.tweenCamera(...custom,2450);
   this.prepareNext();
  }
  if(!i)this.g.view.resize();
 }
 prepareNext(){
  const next=scenes[this.index+1];
  if(this.playing&&next?.[1]&&!this.g.assets.staged)this.g.assets.preload(next[1],next[2],next[5]);
 }
 frame(now){
  if(!this.playing||document.hidden)return;
  const g=this.g,v=g.view;
  if(g.assets.lastError&&g.spot&&!g.assets.pendingView){this.stop();return}
  if(v.tween||g.assets.pendingView)return;
  const [hold,,,,arc]=scenes[this.index];
  if(!this.arrived){
   this.arrived=now;
   this.prepareNext();
   this.vector=v.camera.position.clone().sub(v.controls.target);
  }
  const u=MathUtils.smoothstep(now-this.arrived,0,hold*1000);
  if(!reduced.matches){
   if(this.index===4){
    // Track north along the actual six bridge centres, looking ahead across the causeway.
    const bridges=g.data.bridges.slice(2).reverse();
    const k=u*(bridges.length-1),j=Math.min(Math.floor(k),bridges.length-2);
    const [,x,y]=bridges[j],[,x1,y1]=bridges[j+1];
    const east=MathUtils.lerp(x,x1,k-j),south=-MathUtils.lerp(y,y1,k-j);
    v.camera.position.set(east-64,383-88*u,south+405);
    v.controls.target.set(east-253,0,south-473);
   }else v.camera.position.copy(this.vector).applyAxisAngle(new Vector3(0,1,0),u*arc).add(v.controls.target);
   v.dirty=true;
  }
  if(u===1&&!this.handoff){
   if(this.index+1===scenes.length)this.stop();
   else{
    // Finish the outgoing draw before doing DOM work and detaching its
    // scene. The next frame can start directly on the new flight path.
    this.handoff=setTimeout(()=>{
     this.handoff=null;
     if(this.playing)this.begin(this.index+1)
    },0);
   }
  }
 }
 stop(){
  if(!this.playing)return;
  this.playing=false;
  clearTimeout(this.handoff);this.handoff=null;
  this.g.assets.cancelPreload();
  this.g.assets.takeOver();
  document.body.classList.remove('cruising');
  $('chapter').hidden=true;$('cruise').setAttribute('aria-pressed','false');
  if(this.g.spot)this.g.syncReading();
  else this.g.view.resize();
  if(document.activeElement===document.body||document.activeElement===$('land'))$('gl').focus({preventScroll:true});
 }
}
