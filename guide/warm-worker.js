// One short-lived worker per destination. Transfer buffers, never clone the
// large GLB payloads. Termination also cancels outstanding local reads.
async function read(url){
 const r=await fetch(url);
 if(!r.ok)throw Error('读取失败 '+url);
 return r
}

// Split the two long chains by the same triangle keys used by chainStrips.
// A local index per strip bounds vertex uploads as well as index uploads.
// Copy bit patterns, including the padding on signed packed normals.
function strips(bytes,doc,offset,primitive,transfer){
 function channel(id,type,stride){
  const a=doc.accessors[id],v=doc.bufferViews[a.bufferView];
  if(a.componentType!==type||(v.byteStride||stride)!==stride)throw Error('链条顶点格式异常');
  return new Uint32Array(bytes,offset+(v.byteOffset||0)+(a.byteOffset||0),a.count*stride/4)
 }
 const att=primitive.attributes,index=channel(primitive.indices,5125,4);
 const points=channel(att.POSITION,5126,12),xyz=new Float32Array(points.buffer,points.byteOffset,points.length);
 const normals=channel(att.NORMAL,5120,4),uv=att.TEXCOORD_0==null?null:channel(att.TEXCOORD_0,5126,8);
 const bins=new Map(),lookup=new Uint32Array(normals.length);
 for(let i=0;i<index.length;i+=3){
  const key=Math.floor(xyz[3*index[i]]/18);
  let bin=bins.get(key);
  if(!bin)bins.set(key,bin={count:0});
  bin.count+=3;
 }
 for(const bin of bins.values()){bin.src=new Uint32Array(bin.count);bin.count=0}
 for(let i=0;i<index.length;i+=3){
  const bin=bins.get(Math.floor(xyz[3*index[i]]/18));
  for(let j=i;j<i+3;j++)bin.src[bin.count++]=index[j];
 }
 const result=[];
 for(const {src} of bins.values()){
  // Keep a hard bound even for vertical or exceptionally dense sections.
  for(let start=0;start<src.length;start+=90000){
   const ids=src.subarray(start,start+90000);
   let count=0;
   for(const id of ids)if(!lookup[id])lookup[id]=++count;
   const pos=new Uint32Array(count*3),normal=new Uint32Array(count),tex=uv?new Uint32Array(count*2):null;
   const local=count<65535?new Uint16Array(ids.length):new Uint32Array(ids.length);
   const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
   for(let i=0;i<ids.length;i++){
    const id=ids[i],k=local[i]=lookup[id]-1;
    for(let c=0;c<3;c++){
     pos[3*k+c]=points[3*id+c];
     min[c]=Math.min(min[c],xyz[3*id+c]);max[c]=Math.max(max[c],xyz[3*id+c]);
    }
    normal[k]=normals[id];
    if(tex){tex[2*k]=uv[2*id];tex[2*k+1]=uv[2*id+1]}
   }
   for(const id of ids)lookup[id]=0;
   result.push({pos,normal,tex,local,min,max});
   transfer.push(pos.buffer,normal.buffer,local.buffer);
   if(tex)transfer.push(tex.buffer);
  }
 }
 return result
}
async function decodePage(url,transfer){
 const bytes=await (await read(url)).arrayBuffer(),header=new DataView(bytes);
 if(header.getUint32(0,true)!==0x46546c67||header.getUint32(8,true)!==bytes.byteLength)throw Error('GLB header');
 const n=header.getUint32(12,true);
 const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
 const chains={};
 for(const node of doc.nodes){
  const id=node.extras.sourceId;
  if(id===29||id===46)chains[id]=doc.meshes[node.mesh].primitives.map(p=>strips(bytes,doc,n+28,p,transfer));
 }
 // Single-chain pages have been remapped in full. Releasing their original
 // backing stores here avoids a second 110 MB copy on the main thread.
 if(doc.nodes.every(n=>chains[n.extras.sourceId]))return {doc,chains};
 transfer.push(bytes);
 return {bytes,doc,chains}
}
async function pixels(url,transfer){
 const bitmap=await createImageBitmap(await (await read(url)).blob(),{colorSpaceConversion:'none'});
 try{
  const {width,height}=bitmap;
  const ctx=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);
  const data=ctx.getImageData(0,0,width,height).data.buffer;
  transfer.push(data);
  return data
 }finally{bitmap.close()}
}
self.onmessage=async({data:{id,kind,url}})=>{
 try{
  const transfer=[];
  const result=await (kind==='pixels'?pixels:decodePage)(url,transfer);
  self.postMessage({id,result},transfer)
 }catch(err){self.postMessage({id,error:String(err)})}
};
