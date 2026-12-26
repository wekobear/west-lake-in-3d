// A tap identifies the placed mesh, even when the display uses a reduced crown.
// The matrix index survives model batching. Resolve it back to a named source object.
import * as T from 'three';
const $=id=>document.getElementById(id);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export class InspectPart{
 constructor(scene,displayName){
  this.scene=scene;this.displayName=displayName;
  const panel=this.panel=$('part-pop');
  const canvas=$('gl');
  this.ray=new T.Raycaster();
  $('part-hide').onclick=()=>{this.close();canvas.focus({preventScroll:true})};
  $('part-view').onclick=()=>{
   const selection=this.selection;if(!selection)return;
   const {row,instance}=selection,s=this.scene,v=s.g.view;
   if(!this.enabled()||selection.ticket!==s.ticket)return this.close();
   this.bookmark={spot:s.g.spot,key:s.key,eye:v.camera.position.clone(),at:v.controls.target.clone(),zoom:v.camera.zoom,detail:selection.detail,expand:innerWidth<=680&&!document.body.classList.contains('fullmodel')};
   if(this.bookmark.expand)s.full(true);
   this.close();
   s.enter('item',row,instance).then(()=>{if(s.key==='item')$('together').focus({preventScroll:true})})
  };
  panel.addEventListener('keydown',e=>{
   if(e.key==='Tab'){
    e.preventDefault();
    $(document.activeElement===$('part-view')?'part-hide':'part-view').focus({preventScroll:true})
   }
  });
  canvas.addEventListener('keydown',e=>{
   if(e.key!=='Enter'||!this.enabled())return;
   e.preventDefault();
   const a=canvas.getBoundingClientRect();
   this.hit(a.left+a.width*.5,a.top+a.height*.5,true);
  });
  document.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
   if(panel.hidden&&!(this.bookmark&&scene.key==='item'))return;
   e.preventDefault();e.stopImmediatePropagation();
   if(!panel.hidden){this.close();canvas.focus({preventScroll:true})}
   else this.back();
  },true);
  document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target))this.close()},true);
  window.addEventListener('resize',()=>this.close());
  canvas.addEventListener('wheel',()=>this.close(),{passive:true});
 }
 enabled(){
  const s=this.scene;
  return s.ready&&s.key!=='item'&&s.g.mode==='three'&&s.g.route==null&&s.active&&!s.followCtl?.state&&!s.g.view.tween&&!document.querySelector('dialog[open]')
 }
 close(){
  this.panel.hidden=true;this.selection=null;$('part-dot').hidden=true;
 }
 reset(){this.close();this.bookmark=null}
 enter(item){
  this.close();if(!item)this.bookmark=null
 }
 async back(){
  const s=this.scene,b=this.bookmark;this.bookmark=null;
  if(!b||b.spot!==s.g.spot)return s.enter(s.lastLens||'home');
  if(b.expand)s.full(false);
  const serial=s.ticket+1;await s.enter(b.key);
  if(s.ticket!==serial||!s.ready||s.key!==b.key)return;
  const v=s.g.view,c=v.controls,cam=v.camera,old=c.enableDamping;
  v.tween=null;c.enableDamping=false;c.update();
  cam.position.copy(b.eye);c.target.copy(b.at);c.update();c.enableDamping=old;
  cam.zoom=b.zoom;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  v.dirty=true;$('gl').focus({preventScroll:true});
 }
 hit(x,y,keyboard=false){
  this.close();if(!this.enabled())return;
  const s=this.scene,d=s.model,v=s.g.view;
  const frame=v.canvas.getBoundingClientRect(),px=x-frame.left,py=y-frame.top;
  const ndc=new T.Vector2(px/frame.width*2-1,1-2*py/frame.height);
  this.ray.near=v.camera.near;this.ray.far=v.camera.far;
  v.camera.updateMatrixWorld();
  this.ray.setFromCamera(ndc,v.camera);
  const meshes=[];
  s.active.root.traverseVisible(o=>{if(o.isMesh&&o.userData.placements)meshes.push(o)});
  const hit=this.ray.intersectObjects(meshes,false)[0];
  if(!hit)return;
  const obj=hit.object,p=obj.userData.placements[hit.instanceId??0];
  if(!this.rows||this.rows.length!==d.placed){
   const index=this.rows=new Uint32Array(d.placed);
   d.items.forEach((row,i)=>index.fill(i,row[3],row[3]+row[4]))
  }
  const row=d.items[this.rows[p]];
  if(!row||p<row[3]||p>=row[3]+row[4]||[0,2,3,4].includes(row[0]))return;
  const instance=p-row[3];
  // A railing or stone wall spans tens of metres. Keep the selected point
  // under the lens on entry, leaving the complete object available on demand.
  let detail=null;
  const matrix=new T.Matrix4().fromArray(s.transforms,16*p);
  const worldRadius=d.src[row[0]].r*matrix.getMaxScaleOnAxis();
  if(worldRadius>=12&&d.src[row[0]].layer!=='plants'){
   const inv=matrix.clone().invert();
   const direction=v.camera.position.clone().sub(hit.point).normalize();
   if(Math.abs(direction.y)<.18){direction.y=.28;direction.normalize()}
   // The two rows of thin coping are seen almost edge-on from the boat.
   // Keep the actual hit point, looking down onto roughly one stone.
   const coping=d.src[row[0]].n==='duan_coping';
   if(coping){
    direction.y=0;
    if(direction.lengthSq()<1e-8)direction.z=1;
    direction.normalize().applyAxisAngle(new T.Vector3(0,1,0),.32);
    direction.y=.85;direction.normalize();
   }
   detail={
    at:hit.point.clone().applyMatrix4(inv).toArray(),
    dir:direction.transformDirection(inv).toArray(),
    r:(coping ? .51 : clamp(worldRadius*.052,1.15,3.25))/matrix.getMaxScaleOnAxis()
   }
  }
  this.selection={row,instance,detail,ticket:s.ticket};
  const title=this.displayName(d.names[row[1]])+(row[4]>1?' · '+(instance+1):'');
  $('part-label').textContent=title;$('part-view').title='单独查看'+title;
  const panel=this.panel,point=$('part-dot');panel.hidden=false;point.hidden=false;
  point.style.left=px+'px';point.style.top=py+'px';
  const floor=$('lens-bar').getBoundingClientRect().top-frame.top-6;
  const right=frame.width-panel.offsetWidth-8;
  panel.style.left=clamp(px-panel.offsetWidth/2,8,right)+'px';
  const top=py-panel.offsetHeight-15,bottom=py+15;
  const ceiling=Math.max(0,...['viewnav','hours'].map(id=>$(id).getBoundingClientRect().bottom-frame.top))+6;
  const upper=Math.max(4,floor-panel.offsetHeight);
  const lower=Math.min(ceiling,upper);
  const above=top>=lower||(bottom>upper&&py-lower>floor-py);
  const labelY=clamp(above?top:bottom,lower,upper);
  panel.style.top=labelY+'px';
  // On a short split screen the label itself may occupy the touch point.
  if(py>=labelY-7&&py<=labelY+panel.offsetHeight+7)point.hidden=true;
  if(keyboard)$('part-view').focus({preventScroll:true});
 }
}
