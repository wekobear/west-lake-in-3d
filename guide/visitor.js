// All distances are metres in the same local projection as the Blender lake.
// Direction is clockwise from north, pitch is positive above the horizon.
export const sites=[
 ['duan','断桥残雪','白堤 · 北段',-.078,[794,1801,53,666,1758,3]],
 ['ping','平湖秋月','孤山 · 临湖水院',.292,[24,787,28,-22,873,5]],
 ['su','苏堤春晓','苏堤 · 映波桥',-.09,[-45,-1300,24,-127,-1335,3]],
 ['san','三潭印月','小瀛洲 · 南岸',-.047,[45,-665,22,-19,-609,1.6]],
 ['lei','雷峰夕照','夕照山 · 南麓',.352,[561,-1333,86,483,-1233,49]],
];
const walkSpeed=1.4, eye=1.62;
const length=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n,a.z-b.z);
const clamp=(x,a,b)=>Math.min(b,Math.max(x,a));
const mix=(x,y,t)=>x+(y-x)*t;
export function visitor(paths,geo,reduced){
 const s={mode:'walk',id:'duan',metres:0,seconds:0,bob:0};
 let transition=null;
 function jump(id) {
   if(id==='bai'){
     transition=null;
     Object.assign(s,paths.nearest(558.8,1612.6),{id:'duan',mode:'walk',yaw:3.778,pitch:-.062,bob:0});
     return;
   }
   const site=sites.find(row=>row[0]===id)||sites[0];
   transition=null;
   s.id=site[0];s.bob=0;
   if(s.mode==='walk')Object.assign(s, paths.spawn(s.id), {pitch:site[3]});
   else{
     const [x,n,z,u,v,h]=site[4];
     Object.assign(s,{x,n,z,yaw:Math.atan2(u-x,v-n),pitch:Math.atan2(h-z-eye,Math.hypot(u-x,v-n))});
   }
 }
 // Keep the free camera clear of the relief and major landmarks. Height is
 // above lake datum during flight. Walking always uses the actual path mesh.
 function floor(x,n){
   const h=geo.ground(x,n);
   let limit=Number.isFinite(h)?Math.max(0,h)+4:5;
   for(const [cx,cn,r,z] of [[483,-1233,28,93],[-24,876,17,16]]){
     const d=Math.hypot(cx-x,cn-n);
     limit=Math.max(limit,z*clamp(1-(d-r)/36,0,1));
   }
   return limit;
 }
 function mode(next) {
   if(s.mode===next)return;
   const land=next==='walk';
   const target=land?paths.nearest(s.x,s.n):{x:s.x,n:s.n,z:Math.max(s.z+66,floor(s.x,s.n)+16)};
   const distance=Math.hypot(target.x-s.x,target.n-s.n);
   target.pitch=land?-.065:-.48;
   // Avoid a long, low sweep through the terrain when landing from across the lake.
   const across=land&&distance>16;
   const peak=across?Math.max(s.z,target.z+56,Math.min(450,distance*.46+70)):0;
   transition={from:{...s},target,across,peak,time:0,duration:reduced.matches?0:across?1.85:1.15};
   s.bob=0;s.mode=next;
   if(!transition.duration)animate(0);
 }
 function animate(dt){
   const a=transition,{from:f,target:t}=a;
   a.time+=dt;
   const k=a.duration?Math.min(1,a.time/a.duration):1, ease=v=>v*v*(3-2*v);
   const u=ease(k),v=a.across ? ease(clamp((k-.15)/.47,0,1)) : u;
   s.x=mix(f.x,t.x,v);s.n=mix(f.n,t.n,v);
   s.z=a.across?(k<.56?mix(f.z,a.peak,ease(Math.min(1,k/.27))):mix(a.peak,t.z,ease((k-.56)/.44))):mix(f.z,t.z,u);
   s.pitch=mix(f.pitch,t.pitch,u);
   if(k>=1){
     if(s.mode==='walk'){
       const names=sites.map(row=>row[0]);
       const close=id=>length(s,paths.spawn(id));
       s.id=names.sort((a,b)=>close(a)-close(b))[0];
     }
     transition=null;
   }
 }
 function move(dt,right,forward,up,fast) {
   if(transition){animate(dt);return}
   const flying=s.mode==='fly';
   const speed=flying?(fast?110:32):walkSpeed;
   const step=dt*speed/Math.max(1,Math.hypot(forward,right,flying?up:0));
   const dx=(Math.sin(s.yaw)*forward+Math.cos(s.yaw)*right)*step;
   const dn=(Math.cos(s.yaw)*forward-Math.sin(s.yaw)*right)*step;
   if(flying){
     s.x=clamp(s.x+dx,-2460,2050);s.n=clamp(s.n+dn,-2000,2250);
     s.z=clamp(s.z+up*step,floor(s.x,s.n),1100);
   }else{
     const p=paths.move(s,dx,dn);
     const d=length(s,p);
     if(d>1e-8){s.x=p.x;s.n=p.n;s.z=p.z;s.metres+=d;s.seconds+=dt}
     const bob=(!reduced.matches&&d>1e-8)?.015*Math.sin(2*Math.PI*s.metres/.745):0;
     s.bob=mix(s.bob,bob,1-Math.exp(-dt*24));
   }
 }
 function turn(x,y){
   if(transition)return;
   s.yaw+=x;s.pitch=clamp(s.pitch+y,-1.535,1.405);
 }
 jump('duan');
 return {s,jump,move,mode,turn,eye,get changing(){return !!transition}};
}
