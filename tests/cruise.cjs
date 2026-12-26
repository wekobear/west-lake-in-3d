const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const {url}=require('./preview.cjs')
const dir='scratch/v020-shots'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const p=await b.newPage({viewport:{width:1440,height:900}})
 const run={errors:[],chapters:[]}
 p.on('pageerror',e=>run.errors.push(e.stack))
 p.on('response',r=>{if(r.status()>=400)run.errors.push([r.url(),r.status()])})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))run.errors.push(r.url())})
 p.on('console',e=>{if(e.type()==='error')run.errors.push(e.text().slice(0,800))})
 try{
  await p.goto(url)
  await p.waitForFunction(()=>window.__guide?.view?.basin?.ready)
  await p.locator('#cruise').click()
  const start=Date.now()
  await p.evaluate(()=>{
   const v=__guide.view,render=v.renderer.render
   window.drawTimes=[]
   v.renderer.render=function(scene,camera){
    const result=render.call(this,scene,camera)
    if(camera===v.camera)drawTimes.push([__guide.trip.index,performance.now(),!!v.tween])
    return result
   }
  })
  for(const [i,key]of [null,'home','760','E4',null,'560','258','390',null].entries()){
   await p.waitForFunction(i=>__guide.trip.index===i&&__guide.trip.arrived&&__guide.trip.playing,i,{timeout:30000})
   await p.waitForTimeout(1200)
   const state=await p.evaluate(()=>{
    const g=__guide,v=g.view
    return {name:document.querySelector('#chapter strong').textContent,spot:g.spot,key:g.assets.key,
     ready:g.assets.ready,eye:v.camera.position.toArray(),target:v.controls.target.toArray(),aspect:v.camera.aspect}
   })
   state.ms=Date.now()-start
   await p.screenshot({path:dir+'/flight-'+i+'.jpg',quality:93})
   run.chapters.push(state);console.log(i,state.name,state.ms,state.key)
   assert.equal(state.key,key)
   assert.ok(!key||state.ready)
  }
  await p.waitForFunction(()=>!__guide.trip.playing)
  run.duration=Date.now()-start
  run.frames=await p.evaluate(()=>drawTimes)
  for(const [i,chapter] of run.chapters.entries()){
   const frames=run.frames.filter(([n,,travel])=>n===i&&!travel)
   if(frames.length>1)chapter.orbitFps=+(1000*(frames.length-1)/(frames.at(-1)[1]-frames[0][1])).toFixed(1)
  }
  assert.deepEqual(run.errors,[])
  assert.ok(await p.evaluate(()=>__guide.view.controls.enabled&&!__guide.spot&&!document.body.classList.contains('cruising')))
  run.pass=true
 }finally{
  fs.writeFileSync(dir+'/flight.json',JSON.stringify(run,null,2))
  await b.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
