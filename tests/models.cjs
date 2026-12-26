// Run separately from timing. Read each archive page once through the production
// loader, releasing each geometry page before continuing. Save only counts.
const {chromium}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const url='http://127.0.0.1:5207/',dir='scratch/r63-compare/tour'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  const p=await browser.newPage({reducedMotion:'reduce'})
  const errors=[]
  await p.route('**/*',route=>route.continue()) // switches off the HTTP cache
  p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))errors.push(r.url())})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('pageerror',e=>errors.push(e.stack))
  await p.goto(url)
  await p.waitForFunction(()=>window.__guide?.view?.basin?.ready)
  const result=await p.evaluate(async()=>{
   const assets=__guide.assets
   await assets.init()
   const files=[],seen=new Set()
   for(const [name,[bytes,ids]] of Object.entries(assets.model.files)){
    const page=await assets.page(name)
    if(page.size!==ids.length)throw Error(name)
    for(const id of ids){
     const meshes=page.get(+id),source=assets.model.src[id]
     if(!meshes?.length||seen.has(id)||source.file!==name)throw Error(name+' #'+id)
     let count=0
     for(const [geo,mat] of meshes){
      if(!geo.attributes.position.count||!Number.isFinite(geo.boundingSphere.radius)||!mat)throw Error(name+' invalid geometry '+id)
      count+=geo.index.count/3
     }
     if(count!==source.t)throw Error(name+' triangles '+id+' '+count+' vs '+source.t)
     seen.add(id)
    }
    files.push({name,bytes,meshes:page.size})
    assets.trim()
   }
   return {files,meshes:seen.size,placed:assets.model.placed,textures:assets.textures.size}
  })
  await p.waitForLoadState('networkidle')
  assert.equal(result.files.length,109)
  assert.equal(result.meshes,531)
  assert.deepEqual(errors,[])
  fs.writeFileSync(dir+'/models.json',JSON.stringify({...result,errors},null,2))
  console.log(result.files.length,'GLB',result.meshes,'meshes',result.placed,'transforms',result.textures,'textures')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
