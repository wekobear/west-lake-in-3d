import * as T from 'three';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {Daylight,skylight,sunlight,season} from './sky.js';
import {LakeReflection,reflectScene} from './water.js';
import {landmarks} from './landmarks.js';
import {createPaths} from './paths.js';
import {installCraft} from './craft.js';
import {visitor,sites} from './visitor.js';
import {skiffs} from './skiffs.js';
import {lakeMap} from './lakemap.js';

const $=id=>document.getElementById(id);
const $$=selector=>[...document.querySelectorAll(selector)];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const touch=matchMedia('(pointer: coarse)');
const progress=(t,msg)=>{
  document.querySelector('progress').value=t;
  document.querySelector('output').textContent=msg;
};
let noteTimer;
function tell(text) {
  $('note').textContent=text;
  $('note').classList.add('show');clearTimeout(noteTimer);
  noteTimer=setTimeout(()=>$('note').classList.remove('show'),2450);
}
const pad=n=>String(Math.floor(n)).padStart(2,'0');
const clock=sec=>(sec>=3600?pad(sec/3600)+':':'')+pad(sec/60%60)+':'+pad(sec%60);
function controls(view,walk,paths) {
  const {s}=walk,cam=view.camera;
  const keys=new Set(),canvas=$('world'),stick=$('joystick'),knob=stick.firstElementChild;
  const menu=$('sunmenu');
  let right=0,forward=0,up=0,down=0;
  const pointers=new Map();
  function clear(){
    keys.clear();right=forward=up=down=0;knob.style.transform='';
    for(const [id,p] of pointers)if(p.el.hasPointerCapture(id))p.el.releasePointerCapture(id);
    pointers.clear();
  }
  function jump(id) {
    clear();walk.jump(id);view.guide.spot=s.id;cam.zoom=1;cam.updateProjectionMatrix();
    view.dirty=true;sync();
  }
  const map=lakeMap(view.guide.data,paths,s,jump);
  function change(direction) {
    const i=sites.findIndex(row=>row[0]===s.id);
    jump(sites[(i+direction+sites.length)%sites.length][0]);
  }
  function sync(){
    const fly=s.mode==='fly';
    const [,title,district]=sites.find(([id])=>id===s.id);
    const willow=s.id==='duan'&&s.mode==='walk'&&s.n<1700;
    $('title').textContent=willow?'白堤柳影':title;$('district').textContent=willow?'白堤 · 湖畔步道':district;
    $('height').hidden=!fly;
    $('onfoot').setAttribute('aria-pressed',!fly);$('aloft').setAttribute('aria-pressed',fly);
    $('context').innerHTML=fly?'<kbd>Q E</kbd> 升降':'<kbd>F</kbd> 飞天';
    meter();
  }
  function meter(){
    const fly=s.mode==='fly';
    $('metric').textContent=fly?'湖面上方 '+Math.round(s.z+walk.eye)+' 米':'步行 '+s.metres.toFixed(1)+' 米';
    $('clock').textContent=fly?(touch.matches?'右侧升降':'Shift 加速'):clock(s.seconds);
    document.querySelector('#compass span').style.transform='rotate('+s.yaw+'rad)';
    map();
  }
  function mode(name){
    if(s.mode===name)return;
    clear();walk.mode(name);sync();
    if(name==='fly')tell(touch.matches?'摇杆移动 · 右侧升降':'按 E 上升 · Q 下降 · Shift 加速');
    else tell('返回附近步道');
  }
  $('onfoot').onclick=()=>mode('walk');
  $('aloft').onclick=()=>mode('fly');
  $('prev').onclick=()=>change(-1);$('forward').onclick=()=>change(1);
  $('hour').onclick=()=>menu.hidden=!menu.hidden;
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#sunmenu,#hour'))menu.hidden=true});
  for(const b of $$('[data-hour]'))b.onclick=()=>{
    view.guide.hour=b.dataset.hour;
    document.querySelector('#hour span').textContent=b.textContent;
    for(const item of $$('[data-hour]'))item.setAttribute('aria-pressed',item===b);
    menu.hidden=true;view.dirty=true;
  };
  $('instructions').onclick=()=>$('tips').showModal();
  for(const d of $$('dialog')){
    d.querySelector('button').onclick=()=>d.close();
    d.addEventListener('click',e=>{if(e.target===d)d.close()});
    d.addEventListener('focusin',clear);
  }
  if(!document.fullscreenEnabled)$('fullscreen').hidden=true;
  $('fullscreen').onclick=async()=>{
    try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
    catch{tell('当前浏览器未允许全屏')}
  };
  window.addEventListener('blur',clear);
  document.addEventListener('visibilitychange',clear);
  const motion=/^(Key[WASDEQ]|Arrow(Up|Down|Left|Right)|Shift(Left|Right))$/;
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||document.querySelector('dialog[open]'))return;
    const code=e.code;
    if(motion.test(code)){e.preventDefault();keys.add(code);return}
    if(e.repeat)return;
    if(code==='KeyF')mode(s.mode==='walk'?'fly':'walk');
    if(code==='KeyR')jump(s.id);
    if(code==='Escape')menu.hidden=true;
    if(code==='KeyH'||code==='Escape'&&document.body.classList.contains('clean')){
      document.body.classList.toggle('clean',$('hud').classList.toggle('controls-off'));
    }
    if(/^Digit[1-5]$/.test(code))jump(sites[+code.slice(-1)-1][0]);
  });
  window.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();cam.zoom=T.MathUtils.clamp(cam.zoom*Math.exp(-e.deltaY*.001),.82,2.25);
    cam.updateProjectionMatrix();view.dirty=true;
  },{passive:false});
  function capture(el,drag,end){
    el.addEventListener('pointerdown',e=>{
      if(e.button!==0||[...pointers.values()].some(p=>p.el===el))return;
      el.setPointerCapture(e.pointerId);
      const p={el,x:e.clientX,y:e.clientY};
      pointers.set(e.pointerId,p);drag(e,p);
    });
    el.addEventListener('pointermove',e=>{
      const p=pointers.get(e.pointerId);
      if(p&&p.el===el){drag(e,p);p.x=e.clientX;p.y=e.clientY}
    });
    const stop=e=>{if(pointers.get(e.pointerId)?.el===el){pointers.delete(e.pointerId);end()}};
    for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,stop);
  }
  capture(canvas,(e,p)=>{
    const gain=(e.pointerType==='touch'?.0052:.0036)/cam.zoom;
    walk.turn((e.clientX-p.x)*gain,(p.y-e.clientY)*gain);
  },()=>{});
  capture(stick,e=>{
    const b=stick.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    const scale=Math.max(31,Math.hypot(x,y));
    right=x/scale;forward=-y/scale;
    knob.style.transform='translate('+right*31+'px,'+(-forward*31)+'px)';
  },()=>{right=forward=0;knob.style.transform=''});
  capture($('rise'),()=>up=1,()=>up=0);capture($('sink'),()=>down=1,()=>down=0);
  const held=(a,b)=>Number(keys.has(a)||keys.has(b));
  const params=new URLSearchParams(location.search);
  const hour=$$('[data-hour]').find(b=>b.dataset.hour===params.get('hour'));if(hour)hour.click();
  jump(params.get('spot')||'duan');
  if(params.get('mode')==='fly'&&params.get('spot')!=='bai'){s.mode='fly';jump(s.id)}
  let last=0,nearEdge=false;
  return (dt,time)=>{
    const x=right+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft');
    const y=forward+held('KeyW','ArrowUp')-held('KeyS','ArrowDown');
    const metres=s.metres;
    const wasChanging=walk.changing;
    walk.move(dt,x,y,up-down+held('KeyE')-held('KeyQ'),held('ShiftLeft','ShiftRight'));
    if(wasChanging&&!walk.changing){view.guide.spot=s.id;sync()}
    if((x||y)&&!walk.changing&&s.mode==='walk'&&dt>0&&s.metres===metres){
      if(!nearEdge)tell('已到步道边缘 · 转向或飞天');
      nearEdge=true;
    }else if(!x&&!y||s.metres-metres>dt*.65)nearEdge=false;
    if(time-last>100){
      if(s.id==='duan'&&s.mode==='walk'&&($('title').textContent==='白堤柳影')!==(s.n<1700))sync();
      else meter();
      last=time;
    }
  };
}

async function main(){
  progress(8,'正在展开湖山');
  const canvas=$('world');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const camera=new T.PerspectiveCamera(56,1,.085,16500),scene=new T.Scene();
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  Object.assign(renderer.shadowMap,{enabled:true,type:T.PCFSoftShadowMap,autoUpdate:false,needsUpdate:true});
  scene.background=new T.Color(0xbad5df);scene.fog=new T.FogExp2(0xc6dadb,.00043);
  const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight(),fill=new T.DirectionalLight();
  fill.position.set(.55,.53,1);sun.castShadow=true;
  sun.shadow.mapSize.setScalar(touch.matches?1024:2048);
  sun.shadow.normalBias=.026;sun.shadow.bias=-.00016;
  Object.assign(sun.shadow.camera,{left:-58,right:58,bottom:-58,top:58,near:.2,far:460});
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun,sun.target,hemi,fill);
  const [data,{scene:glb},{installGeo}]=await Promise.all([
    fetch('./data.json').then(r=>r.json()),
    new GLTFLoader().loadAsync('./lake.glb',e=>progress(9+Math.round(34*e.loaded/(e.total||47280808)),'正在展开湖山')),
    import('./geolayer.js')
  ]);
  const view={scene,camera,renderer,glb,guide:{data,spot:'duan',hour:'noon'},dirty:true,radius:4000};
  scene.add(glb);glb.updateMatrixWorld(true);
  let water;
  glb.traverse(m=>{if(m.isMesh&&m.material.name.startsWith('湖水'))water=m});
  if(!water)throw Error('找不到湖面');
  // Long horizontal sight lines gather haze even in clear weather.
  // Keep the guide and offline film viewer independent of this entry point.
  T.ShaderChunk.fog_fragment=T.ShaderChunk.fog_fragment.replace(
    '1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth )',
    '1.0 - exp( - fogDensity * vFogDepth * (0.62 + 0.58 * fogDensity * vFogDepth) )');
  const light=new Daylight(view,sun,hemi,fill),sky=skylight('san',view);
  const lightState={sky,arm:218,power:[2.38,1.74,.48]};scene.add(sky);
  sky.material.fragmentShader=sky.material.fragmentShader.replace('void main()',`
      float mistHash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float mistGrain(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mistHash(i),mistHash(i+vec2(1,0)),f.x),mix(mistHash(i+vec2(0,1)),mistHash(i+1.),f.x),f.y);
      }
      void main()`).replace('gl_FragColor=vec4(mistColor(d),1.);',`
      vec2 uvCloud=4.*d.xz/(.12+max(d.y,.02));
      float vapour=0.,weight=.5;
      for(int i=0;i<6;i++){
        vapour+=mistGrain(uvCloud)*weight;
        uvCloud=mat2(1.68,1.21,-1.21,1.68)*uvCloud+vec2(11.,37.);
        weight*=.51;
      }
      float puff=smoothstep(.47,.78,vapour)*smoothstep(.02,.38,d.y);
      col=mix(col,vec3(.92,.918,.914)*vec3(1.,1.-season.z*.26,1.-season.z*.52),puff*.45);
      gl_FragColor=vec4(mistColor(d),1.);`);
  progress(48,'正在对齐山脊与湖岸');
  const geo=await installGeo({scene,glb,data});
  const paths=createPaths(data),walk=visitor(paths,geo,reduced),{s}=walk;
  camera.position.set(s.x,s.z+walk.eye,-s.n);
  progress(66,'正在种下堤上垂柳');
  const craft=await installCraft({scene,glb,data,camera,renderer});
  const reflection=new LakeReflection(view,water);
  reflection.mat.defines.ROAM=1;
  progress(81,'正在安放五景精模');
  const detail=await landmarks(scene,glb,view);
  const step=controls(view,walk,paths),boats=skiffs(scene,reduced);
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt((touch.matches?1250000:2400000)/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=camera.aspect<.95?74:56;
    camera.updateProjectionMatrix();view.dirty=true;
  };
  resize();window.addEventListener('resize',resize);
  const saved=new T.Matrix4(),haze=new T.Color(0xc0d6df),gold=new T.Color(0xf5c79f);
  let shadowHeading=0,last=null,mirrorTime=0,shadowPos=new T.Vector3(1e7,0,0),frame=0,elapsed=0;
  document.addEventListener('visibilitychange',()=>{last=null});
  function render(time){
    if(document.hidden){last=null;requestAnimationFrame(render);return}
    const dt=last===null?0:Math.max(0,Math.min(.5,(time-last)*.001));
    last=time;elapsed+=dt;
    step(dt,time);
    camera.position.set(s.x,s.z+walk.eye+s.bob,-s.n);
    camera.rotation.set(s.pitch,-s.yaw,0,'YXZ');camera.updateMatrixWorld();
    const near=s.mode==='fly'&&!walk.changing?Math.min(2.5,.085+s.z*.012):.085;
    if(near!==camera.near){camera.near=near;camera.updateProjectionMatrix();view.dirty=true}
    detail.update(camera.position);craft.update(reduced.matches?0:elapsed);boats(elapsed);
    light.update(time,lightState);
    scene.fog.color.copy(haze).lerp(gold,season.value.z*.74);
    scene.fog.density=(.000451+.00019*season.value.x+.00004*season.value.z)/(1+s.z*.00062);
    if(shadowPos.distanceToSquared(camera.position)>49||view.dirty||s.mode==='fly'&&Math.abs(s.yaw-shadowHeading)>.17){
      shadowHeading=s.yaw;
      shadowPos.copy(camera.position);sun.target.position.copy(shadowPos);
      if(s.mode==='fly'){
        const ahead=Math.min(135,Math.max(0,-s.pitch*1.7)*s.z*1.26);
        sun.target.position.x+=Math.sin(s.yaw)*ahead;
        sun.target.position.z-=Math.cos(s.yaw)*ahead;
        sun.target.position.y=Math.min(s.z,19);
      }
      sun.position.copy(sun.target.position).addScaledVector(sunlight.value,lightState.arm);
      renderer.shadowMap.needsUpdate=true;
    }
    if(view.dirty||!saved.equals(camera.matrixWorld)||!reduced.matches&&time-mirrorTime>160){
      mirrorTime=time;
      saved.copy(camera.matrixWorld);reflectScene(reflection);view.dirty=false;
    }
    reflection.mat.uniforms.roamPhase.value=reduced.matches?0:elapsed;
    renderer.render(scene,camera);
    if(++frame===2){$('hud').inert=false;$('loader').classList.add('done');setTimeout(()=>$('loader').hidden=true,650)}
    requestAnimationFrame(render);
  }
  window.__roam={snapshot:()=>({...s,changing:walk.changing,frame,elapsed,eye:camera.position.y,hour:view.guide.hour,
    draw:{...renderer.info.render},models:detail.status,geo:geo.stats,craft:craft.stats,mirrors:reflection.count})};
  progress(97,'正在点亮湖光');
  render(performance.now());
}
main().catch(e=>{
  console.error(e);
  progress(100,'场景加载失败，请检查本地资源或开启硬件加速后刷新');
  document.querySelector('#loader a').hidden=false;
});
