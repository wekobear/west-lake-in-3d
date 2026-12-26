// Real-time measurements only. Avoid readbacks (including screenshots) during the flight.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const {url}=require('./preview.cjs')
const dir='scratch/round3'
fs.mkdirSync(dir,{recursive:true})
const keys=[null,'home','760','E4',null,'560','258','390',null]
async function fly(browser,width,height){
 const p=await browser.newPage({viewport:{width,height},isMobile:width===390,hasTouch:width===390,
  deviceScaleFactor:1,reducedMotion:'no-preference'})
 const run={width,height,errors:[]}
 p.on('pageerror',e=>run.errors.push(e.stack))
 p.on('response',r=>{if(r.status()>=400)run.errors.push([r.url(),r.status()])})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))run.errors.push(r.url())})
 p.on('console',e=>{if(e.type()==='error'||e.text().includes('巡游预热失败'))run.errors.push(e.text().slice(0,800))})
 try{
  await p.goto(url+'?classic=1')
  await p.waitForFunction(()=>window.__guide?.view?.basin?.ready)
  await p.click('[data-hour=noon]')
  await p.evaluate(()=>{
   const {view:v,trip,assets}=__guide,render=v.renderer.render
   const data=window.flight={raf:[],main:[],chapters:[],tasks:[],staged:[],started:0}
   new PerformanceObserver(list=>{
    for(const t of list.getEntries())if(data.started&&t.startTime>=data.started)
     data.tasks.push([+(t.startTime-data.started).toFixed(1),t.duration])
   }).observe({type:'longtask'})
   // Include the initial click, inter-chapter frames and the final handover.
   document.querySelector('#cruise').addEventListener('click',()=>{
    data.started=performance.now()
    data.main.push([0,0]);data.raf.push([0,0])
   },{capture:true,once:true})
   const elapsed=()=>performance.now()-data.started
   v.renderer.render=function(scene,camera){
    const result=render.call(this,scene,camera)
    if(camera===v.camera&&data.started&&!data.done){
     data.main.push([trip.index,elapsed(),!!v.tween])
     if(!trip.playing)data.finished=true
    }
    return result
   }
   function record(){
    if(data.started){
     const i=trip.index
     data.raf.push([i,elapsed()])
     const job=assets.staged
     if(job&&job.key!==assets.key&&job.bundle?.mirror){
      if(job.bundle.node.parent)throw Error('Preloaded mesh mounted before arrival')
      data.staged[i]=job.key
     }
     if(trip.playing&&trip.arrived&&!data.chapters[i]&&performance.now()-trip.arrived>1200){
      const counted={}
      for(const mesh of assets.active?.root.children??[]){
       const id=mesh.userData.original
       if(id==null)continue
       counted[id]=(counted[id]||0)+mesh.geometry.index.count/3*(mesh.isInstancedMesh?mesh.count:1)
      }
      data.chapters[i]={name:document.querySelector('#chapter strong').textContent,spot:__guide.spot,
       key:assets.key,ready:assets.ready,reflected:assets.mirror?.count,waves:assets.active?.clock?.zone.name,
       renderedGeometry:Object.values(counted).reduce((a,b)=>a+b,0),chains:[counted[29],counted[46]],
       placed:assets.active?.placed,triangles:assets.active?.total,eye:v.camera.position.toArray(),target:v.controls.target.toArray(),
       aspect:v.camera.aspect,ms:Math.round(elapsed())}
     }
     if(data.finished){
      data.timeline=trip.timeline.map(job=>{
       const row={chapter:job.chapter,key:job.key}
       for(const k of ['prewarmStart','geoReady','mirrorReady','chapterSwitch'])row[k]=job[k]-data.started
       row.lead=row.chapterSwitch-row.mirrorReady
       return row
      })
      data.done=true;return
     }
    }
    requestAnimationFrame(record)
   }
   requestAnimationFrame(record)
  })
  await p.click('#cruise')
  await p.waitForFunction(()=>flight.done,null,{timeout:115000,polling:300})
  Object.assign(run,await p.evaluate(()=>flight))
  run.duration=Math.round(run.raf.at(-1)[1])
  const maxGap=(stream,i)=>Math.max(...stream.map(([n,t],j)=>j&&n===i?t-stream[j-1][1]:0))
  for(const [i,chapter] of run.chapters.entries()){
   const frames=run.main.filter(([n,,travel])=>n===i&&travel===false)
   chapter.orbitFps=+(1000*(frames.length-1)/(frames.at(-1)[1]-frames[0][1])).toFixed(1)
   chapter.mainMax=maxGap(run.main,i)
   chapter.rafMax=maxGap(run.raf,i)
   const start=run.main.find(([j])=>j===i)[1],end=run.main.find(([j])=>j>i)?.[1]??Infinity
   chapter.longMax=Math.max(0,...run.tasks.filter(([t])=>t>=start&&t<end).map(([,d])=>d))
   console.log(width,i+1,chapter.name,chapter.mainMax.toFixed(1),chapter.rafMax.toFixed(1),chapter.orbitFps,chapter.longMax)
  }
  for(const row of run.timeline)console.log(row.key,'start / geometry / mirror / switch / lead (ms)',
   ...['prewarmStart','geoReady','mirrorReady','chapterSwitch','lead'].map(k=>row[k]?.toFixed(1)))
  assert.deepEqual(run.errors,[])
  assert.equal(run.timeline.length,6)
  assert.ok(run.tasks.every(([,ms])=>ms<150),JSON.stringify(run.tasks))
  assert.equal(run.chapters.length,9)
  assert.ok(await p.evaluate(()=>__guide.view.controls.enabled&&!__guide.spot&&!__guide.assets.staged&&!__guide.assets.approach&&!document.body.classList.contains('cruising')))
  for(const [i,key] of keys.entries()){
   const chapter=run.chapters[i]
   assert.equal(chapter.key,key)
   if(key){
    assert.ok(chapter.ready&&chapter.reflected>0)
    assert.equal(chapter.renderedGeometry,chapter.triangles)
    if(key==='390'){
     assert.deepEqual(chapter.chains,[1548240,926100])
     assert.equal(chapter.waves,'boat')
    }
    assert.equal(run.staged[i-1],key,'missing previous chapter warmup for '+key)
    const timing=run.timeline.find(row=>row.key===key)
    assert.equal(timing.chapter,i)
    assert.ok(timing.prewarmStart<=timing.geoReady&&timing.geoReady<=timing.mirrorReady&&timing.lead>=1000,JSON.stringify(timing))
   }
   assert.ok(chapter.rafMax<150&&chapter.mainMax<150,JSON.stringify(chapter))
  }
  run.pass=true
 }finally{
  fs.writeFileSync(dir+'/cruise-'+width+'.json',JSON.stringify(run))
  await p.close()
 }
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  for(const [w,h] of [[390,844],[1440,900]])if(!process.argv[2]||+process.argv[2]===w)await fly(b,w,h)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
