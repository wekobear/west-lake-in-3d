// GitHub Pages stores the lossless gzip stream as .pack so that the host
// does not try to interpret it based on a .gz extension.
export async function binary(path, progress) {
  const url=path+'.pack?v=0.1.1';
  const res=await fetch(url);
  if (!res.ok || !res.body) throw new Error('无法读取资源 '+url+' ('+res.status+')');
  let stream=res.body;
  if (progress){
    const total=Number(res.headers.get('Content-Length'));let loaded=0;
    stream=stream.pipeThrough(new TransformStream({transform(bytes,ctrl){
      loaded+=bytes.length;progress({loaded,total,lengthComputable:total>0});ctrl.enqueue(bytes)
    }}))
  }
  const blob=await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return blob
}
