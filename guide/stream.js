// Keep CPU work and GL submissions cooperative. A destination's fetch,
// vegetation, assembly and GPU jobs share one frame budget.
export function workBudget(signal){
 let until=performance.now()+4,frame;
 return async function checkpoint(force=false){
  signal?.throwIfAborted();
  if(!force&&performance.now()<until)return;
  frame??=new Promise(requestAnimationFrame).then(()=>{frame=null;until=performance.now()+4});
  await frame;
  signal?.throwIfAborted();
 };
}

// Detach synchronously. Retire only unreachable objects in a separate 1.5 ms
// slice so deleting the previous shot's VAOs never competes with its handoff.
const retired=[];
let running=false;
export function retire(object){
 retired.push(object);
 if(!running){running=true;afterPaint()}
}
function afterPaint(){requestAnimationFrame(()=>setTimeout(drain,0))}
function drain(){
 const end=performance.now()+1.5;
 while(retired.length&&performance.now()<end)retired.pop().dispose();
 if(retired.length)afterPaint();
 else running=false
}

export function decoder(signal){
 const worker=new Worker(new URL('./warm-worker.js',import.meta.url),{type:'module'});
 const jobs=new Map();
 let serial=0,closed=false;
 function close(){
  if(closed)return;
  closed=true;
  signal.removeEventListener('abort',close);
  worker.terminate();
  for(const {reject} of jobs.values())reject(signal.reason||Error('精模解码中止'));
  jobs.clear()
 }
 signal.addEventListener('abort',close,{once:true});
 worker.onmessage=({data:{id,result,error}})=>{
  const job=jobs.get(id);
  if(!job)return;
  jobs.delete(id);
  if(error)job.reject(Error(error));else job.resolve(result)
 };
 worker.onerror=close;
 function read(kind,url){
  signal.throwIfAborted();
  if(closed)throw Error('精模解码线程不可用');
  return new Promise((resolve,reject)=>{
   const id=++serial;
   jobs.set(id,{resolve,reject});
   worker.postMessage({id,kind,url})
  })
 }
 return {read,close}
}

// r160 can allocate immutable texture storage without reading DOM pixels.
// Copy aligned RGBA bands into that storage, then build mipmaps once, on
// the final band. Leave source, orientation, filtering and colour space intact.
export async function upload(renderer,tex,worker,step){
 const {image}=tex;
 if(!image?.src||renderer.properties.get(tex).__version===tex.version)return;
 const {width,height}=image;
 if(!width||!height)return;
 if(!renderer.capabilities.isWebGL2||width*height<262144){
  await image.decode?.().catch(()=>{});
  await step();renderer.initTexture(tex);return
 }
 const bytes=await worker.read('pixels',image.src);
 if(bytes.byteLength!==width*height*4)throw Error('贴图尺寸不匹配');
 const mip=tex.generateMipmaps;
 const lines=Math.max(1,Math.floor(262144/width));
 try{
  await step();
  tex.isFramebufferTexture=true;tex.generateMipmaps=false;
  try{renderer.initTexture(tex)}finally{delete tex.isFramebufferTexture;tex.generateMipmaps=mip}
  for(let y=0;y<height;y+=lines){
   await step();
   const h=Math.min(lines,height-y);
   const data=new Uint8Array(bytes,y*width*4,h*width*4);
   tex.generateMipmaps=mip&&y+h===height;
   try{
    renderer.copyTextureToTexture({x:0,y:tex.flipY?height-y-h:y},{isDataTexture:true,image:{width,height:h,data}},tex);
   }finally{tex.generateMipmaps=mip}
  }
 }catch(err){
  // A subsequent direct visit must never reuse a partially uploaded texture.
  tex.dispose();throw err
 }
}
