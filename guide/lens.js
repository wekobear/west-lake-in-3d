import * as T from 'three';
const $=id=>document.getElementById(id);
export const lookHint = (room=false) => {
 const turn=room?'环顾':'旋转';
 return innerWidth<=480?'拖动'+turn+' · 点选构件':(room?'室内视角':'精细三维')+'　·　拖动'+turn+'，点选构件';
};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
/* 断桥 258 · 跟拍：在真实三维模型上回放母版采样轨迹（bridge-camera.json）。
 * 轨迹帧为 [x,y,z,dirX,dirY,dirZ,upX,upY,upZ]（Three.js 坐标），含横滚：
 * 朝向由 dir+up 组建基，不锁 camera.up。湖面水波与拱下反光共用
 * assets.active.clock 的 24 Hz 时间线（bridge 波区同为 288 帧）。
 * 轨迹文件只在主动按下「跟拍」时请求一次，失败即留在自由视角。 */
// Protect vertical framing in a short portrait split view. The render
// projection stays at the canvas aspect; only the angle of view widens.
const docked=matchMedia('(max-width:680px) and (min-height:530px) and (orientation:portrait)');
export function fieldAspect(aspect){
 return Math.max(.72,docked.matches&&!document.body.classList.contains('fullmodel')?Math.min(aspect,1.17):aspect)
}
export class BridgeFollow{
 constructor(a){
  this.a=a;this.g=a.g;
  this.pos=new T.Vector3();this.dir=new T.Vector3();this.up=new T.Vector3();
  this.x=new T.Vector3();this.y=new T.Vector3();this.z=new T.Vector3();this.m=new T.Matrix4();
  this.btn=$('bridge-follow');this.exit=$('follow-exit');this.play=$('bridge-play');
  this.motion=matchMedia('(prefers-reduced-motion: reduce)');
  this.motion.addEventListener('change',()=>{
   if(this.motion.matches&&this.state){this.state.running=false;this.status()}
  });
  this.state=null;this.data=null;this.loading=null;this.fetchTicket=null;
  this.btn.onclick=()=>this.toggle();
  this.exit.onclick=()=>{this.stop(true);this.btn.focus({preventScroll:true})};
  // Esc 退出跟拍：capture 抢在 app.js 的「Esc 回全湖」之前，弹窗打开时不抢。
  this.esc=e=>{
   if(e.key!=='Escape'||!this.state||document.querySelector('dialog[open]'))return;
   e.preventDefault();e.stopPropagation();this.stop(true);this.btn.focus({preventScroll:true});
  };
  document.addEventListener('keydown',this.esc,true);
 }
 syncVis(){
  this.btn.hidden=this.a.key!=='258'||!this.a.ready;
  if(this.btn.hidden)this.stop(false);
 }
 /** 轨迹获取与校验：首个请求由 toggle() 触发，成功后缓存复用 */
 track(){
  if(!this.loading)this.loading=fetch('./detail/bridge-camera.json').then(r=>{
   if(!r.ok)throw Error('bridge-camera.json: HTTP '+r.status);
   return r.json();
  }).then(d=>{
   const f=d&&d.frames;
   if(!Array.isArray(f)||f.length!==288||d.fps!==24||!Number.isFinite(d.hFov)||d.hFov<5||d.hFov>140||
     f.some(p=>!Array.isArray(p)||p.length!==9||p.some(v=>!Number.isFinite(v))||Math.abs(Math.hypot(...p.slice(3,6))-1)>.001||Math.abs(Math.hypot(...p.slice(6))-1)>.001||Math.abs(p[3]*p[6]+p[4]*p[7]+p[5]*p[8])>.001))throw Error('轨迹数据不完整');
   return this.data=d;
  }).catch(e=>{this.loading=null;throw e});
  return this.loading
 }
 async toggle(){
  if(this.state&&this.state.serial!==this.a.ticket)this.stop(false);
  const s=this.state;
  if(s){ // 播放 ⇄ 暂停 ⇄ 重播（暂停保持当前构图）
   if(s.ended){s.elapsed=0;s.frame=0;s.ended=false;s.running=true;s.shownSec=null} // 从头重播
   else s.running=!s.running;
   s.last=0;
   this.status();this.g.view.dirty=true;
   return;
  }
  if(!this.a.ready||this.a.key!=='258'||this.g.route!=null)return;
  const serial=this.a.ticket, v=this.g.view;
  if(serial===this.fetchTicket)return;
  this.fetchTicket=serial;
  const current=()=>this.a.ticket===serial&&this.a.key==='258'&&this.g.route==null&&v===this.g.view;
  this.btn.setAttribute('aria-busy','true');
  try{await this.track()}catch(e){
   if(!current())return;
   console.warn('跟拍轨迹不可用',e);
   $('load-state').textContent=innerWidth<=480?'跟拍轨迹不可用':'跟拍轨迹不可用 · 保留自由视角';
   return;
  }finally{
   if(this.fetchTicket===serial){this.fetchTicket=null;this.btn.removeAttribute('aria-busy')}
  }
  if(!v?.camera||!current())return;
  v.tween=null;
  const n=this.data.frames.length;
  this.state={serial,data:this.data,elapsed:0,frame:0,end:n-1,running:true,ended:false,last:0,shown:null};
  v.controls.enabled=false;
  this.exit.hidden=false;this.btn.setAttribute('aria-pressed','true');
  this.status();v.dirty=true;
 }
 status(){
  const s=this.state;
  this.btn.textContent=s?(s.running?'暂停跟拍':s.ended?'重播跟拍':'继续跟拍'):'跟拍';
  this.btn.setAttribute('aria-pressed',String(Boolean(s&&s.running)));
  this.exit.hidden=!s;
  this.play.parentElement.classList.toggle('following',!!s);

  const st=$('load-state');
  if(!s){if(st.textContent.startsWith('跟拍'))st.textContent=lookHint();return}
  st.textContent=s.running?'跟拍 · 播放中':s.ended?'跟拍结束 · 可重播':'跟拍暂停 · 可继续';
 }
 // Transport is driven before drawing, so the compass and mirror see the same pose.
 frame(v,now){
  const s=this.state;
  if(!s)return;
  if(s.serial!==this.a.ticket||this.a.key!=='258'||this.g.route!=null){this.stop(false);return}
  if(s.running){
   if(s.last)s.elapsed+=Math.min(.12,Math.max(0,(now-s.last)*.001));
   s.last=now;
   const f=Math.min(s.end,s.elapsed*s.data.fps);
   if(f>=s.end){s.elapsed=s.end/s.data.fps;s.running=false;s.ended=true;this.status()}
   this.applyFrame(v,f);
   const sec=Math.floor(f/s.data.fps);
   if(sec!==s.shownSec&&s.running){s.shownSec=sec;$('load-state').textContent='跟拍　'+sec+' / 12 秒'}
   v.dirty=true
  }else if(v.dirty)this.applyFrame(v,s.frame);
  const clock=this.a.active?.clock;
  if(clock?.bound&&!clock.closed){
   clock.running=false;clock.last=0;
   const fi=s.frame;clock.elapsed=fi/24;
   if(clock.frame!==fi)clock.renderAt(fi)
  }
 }
 /** 位姿回放：帧间线性插值，dir+up 组建含横滚的旋转基 */
 applyFrame(v,f){
  const s=this.state,frames=s.data.frames,n=frames.length;
  f=clamp(f,0,n-1);s.frame=f;
  const i=Math.min(Math.floor(f),Math.max(0,n-2)),t=n>1?clamp(f-i,0,1):0;
  const A=frames[i],B=frames[i+1]||A;
  this.pos.set(A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,A[2]+(B[2]-A[2])*t);
  this.dir.set(A[3]+(B[3]-A[3])*t,A[4]+(B[4]-A[4])*t,A[5]+(B[5]-A[5])*t).normalize();
  this.up.set(A[6]+(B[6]-A[6])*t,A[7]+(B[7]-A[7])*t,A[8]+(B[8]-A[8])*t).normalize();
  this.z.copy(this.dir).negate();
  this.x.crossVectors(this.up,this.z);
  if(this.x.lengthSq()<1e-10){this.x.set(1,0,0).cross(this.z);if(this.x.lengthSq()<1e-10)this.x.set(0,0,-1)}
  this.x.normalize();
  this.y.crossVectors(this.z,this.x);
  this.m.makeBasis(this.x,this.y,this.z);
  const cam=v.camera;
  cam.position.copy(this.pos);
  cam.quaternion.setFromRotationMatrix(this.m);
  // 横向视场适配与 applyLens 同式：hFov 随纵横比换算竖直 fov
  cam.fov=Math.min(86,2*Math.atan(Math.tan(s.data.hFov*Math.PI/360)/fieldAspect(cam.aspect))*180/Math.PI);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  v.controls.target.copy(this.pos).addScaledVector(this.dir,8); // 供退出后无缝接回环绕
 }
 stop(restore){
  const s=this.state;
  if(!s)return;
  this.state=null;
  this.btn.textContent='跟拍';this.btn.setAttribute('aria-pressed','false');
  this.exit.hidden=true;
  const v=this.g.view,clock=this.a.active&&this.a.active.clock;
  if(v){
   v.controls.enabled=true;
   this.a.applyLens(); // 恢复当前机位的横向视场适配
   if(restore){
    const c=this.a.model&&this.a.model.cameras['258'];
    if(c){const a=new T.Vector3(...c[0]);v.tweenCamera(a,a.clone().addScaledVector(new T.Vector3(...c[1]),c[3]),matchMedia('(prefers-reduced-motion: reduce)').matches?1:580)}
    v.dirty=true;
   }
  }
  this.play.parentElement.classList.remove('following');
  if(clock?.bound&&!clock.closed){clock.running=false;clock.status()} // 水波按钮交还 LakeTime
  const st=$('load-state');
  if(st.textContent.startsWith('跟拍'))st.textContent=lookHint();
 }
}
