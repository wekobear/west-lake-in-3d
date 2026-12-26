const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {url}=require('./preview.cjs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--enable-gpu']})
 try {
 const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'})
 const errors=[]
 p.on('console',m=>{if(['warning','error'].includes(m.type())) errors.push(m.text().slice(0,130))})
 p.on('pageerror',e=>errors.push(e.stack))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
 await p.goto(url)
 await p.waitForFunction(()=>window.__guide?.view?.song?.models.groups.has('lei'))
 const result=await p.evaluate(async()=>{
  const {cameras,chapters}=await import('/song/content.js')
  const {dataShot,shotFor}=await import('/song/camera.js')
  const {Raycaster,Vector3}=await import('/vendor/three.module.js')
  const v=__guide.view,ray=new Raycaster()
  const result=[]
  function check(name,[a,b,fov]) {
    const start=new Vector3(...a),aim=new Vector3(...b),direction=aim.clone().sub(start)
    const distance=direction.length()
    ray.set(start,direction.normalize());ray.far=distance*.92
    const nearest=ray.intersectObjects([v.glb,v.region.city],true).find(h=>h.object.visible)
    const floor=v.groundAt(start.x,start.z)
    ray.set(new Vector3(start.x,900,start.z),new Vector3(0,-1,0));ray.far=1200
    const h=ray.intersectObject(v.region.city)[0]?.point?.y || 0
    result.push({name,eye:a.map(n=>+n.toFixed(2)),aim:b.map(n=>+n.toFixed(2)),distance,
      elevation:+(start.y-Math.max(floor,h)).toFixed(1),block:nearest && [+(nearest.distance/distance).toFixed(2),nearest.object.name]})
  }
  for(const aspect of [390/568,390/844,1440/900,1920/1080]) {
    for(const c of chapters) for(const mode of ['aerial','boat','walk']) {
      check(c.id+' '+mode+' '+aspect.toFixed(2),shotFor(c,mode,aspect))
    }
  }
  for(const c of cameras)check(c.id,dataShot(c,v))
  return result
 })
 fs.mkdirSync('scratch/v021',{recursive:true})
 fs.writeFileSync('scratch/v021/optics.json',JSON.stringify(result,null,2))
 const invalid=result.filter(t=>t.elevation<1||t.block)
 console.log('sightlines',result.length,'obstructions',invalid.map(v=>[v.name,v.elevation,v.block]))
 // A direct hash on a fresh document must hand the camera back to R62.
 await p.goto('about:blank')
 await p.goto(url+'#duan/258')
 await p.waitForFunction(()=>window.__guide?.assets.ready||window.__guide?.assets.lastError,null,{timeout:24000})
 assert.deepEqual(await p.evaluate(()=>[__guide.spot,__guide.assets.key,__guide.assets.ready,!!__guide.view.song]),['duan','258',true,false])
 await p.evaluate(()=>__guide.go('overview'))
 await p.waitForFunction(()=>__guide.view.song?.models.groups.has('lei'))
 assert.equal(await p.locator('[data-song-cinema]').count(),1)
 assert.deepEqual(errors,[])
 assert.equal(invalid.length,0)
 } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
