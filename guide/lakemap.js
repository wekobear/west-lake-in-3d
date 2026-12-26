import {sites} from './visitor.js';
export function lakeMap(data,paths,s,jump) {
 const mini=document.querySelector('#mini canvas');
 const large=document.querySelector('#mapcanvas');
 const chooser=document.querySelector('#chooser');
 const buttons=document.querySelector('#sites');
 const base=large.cloneNode(),ink=base.getContext('2d');
 const px=x=>400+(x+190)*.157,py=n=>383-(n-120)*.157;
 function stroke(path){
   ink.beginPath();
   for(const line of path)line.forEach(([x,n],i)=>i?ink.lineTo(px(x),py(n)):ink.moveTo(px(x),py(n)));
 }
 ink.fillStyle='#83c5c2';
 for(const rings of data.water){stroke(rings);ink.fill('evenodd')}
 ink.lineWidth=3.4;ink.lineJoin='round';ink.strokeStyle='#fff3ca';
 stroke(paths.lines);ink.stroke();
 const points=sites.map(([id,name],i)=>{
   const p=paths.spawn(id),b=document.createElement('button');
   b.textContent=name;b.setAttribute('aria-label','前往'+name);
   b.onclick=()=>{chooser.close();jump(id)};
   buttons.appendChild(b);
   const [x,y]=[[69,14],[49,34],[25,80],[51,58],[75,80]][i];
   b.style.left=x+'%';b.style.top=y+'%';
   return {x:px(p.x),y:py(p.n),id,b};
 });
 function draw(canvas){
   const ctx=canvas.getContext('2d'),small=canvas===mini;
   ctx.setTransform(canvas.width/800,0,0,canvas.height/800,0,0);
   ctx.clearRect(0,0,800,800);
   if(small){ctx.translate(48,6);ctx.scale(.88,.88)}
   ctx.drawImage(base,0,0);
   for(const {x,y,b,id} of points){
     ctx.fillStyle=small?'#fff8d7':'#315c4e';
     ctx.beginPath();ctx.arc(x,y,small?11:7,0,Math.PI*2);ctx.fill();
     if(!small){
       b.setAttribute('aria-current',id===s.id);
       const size=Math.min(canvas.clientWidth,canvas.clientHeight);
       ctx.beginPath();ctx.moveTo(x,y);
       ctx.lineTo(400+(b.offsetLeft-canvas.clientWidth/2)*800/size,400+(b.offsetTop-canvas.clientHeight/2)*800/size);
       ctx.lineWidth=2;ctx.strokeStyle='#315c4e';ctx.stroke();
     }
   }
   ctx.translate(px(s.x),py(s.n));ctx.rotate(s.yaw);
   if(!small)ctx.scale(.68,.68);
   ctx.beginPath();ctx.moveTo(0,-47);ctx.lineTo(-25,27);ctx.lineTo(0,16);ctx.lineTo(25,27);ctx.closePath();
   ctx.lineWidth=7;ctx.lineJoin='round';ctx.strokeStyle='#fffbe7';ctx.fillStyle='#ce4a29';ctx.stroke();ctx.fill();
 }
 document.querySelector('#willow').onclick=()=>{chooser.close();jump('bai')};
 document.querySelector('#mini').onclick=()=>{chooser.showModal();draw(large)};
 return ()=>{draw(mini);if(chooser.open)draw(large)};
}
