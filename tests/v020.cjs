// Fresh-context, full-motion validation. Run without other benchmarks on the GPU.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const {url}=require('./preview.cjs')
const dir='scratch/v020-shots'
fs.mkdirSync(dir,{recursive:true})
const sizes=[[390,568],[390,844],[1440,900],[1920,1080]]
async function visit(b,width,height){
 const id=width+'x'+height,mobile=width<600
 const p=await b.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1})
 const stats={id,errors:[],bad:[],external:[],captures:[]}
 const save=()=>fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify(stats,null,2))
 const $=s=>p.locator(s)
 const click=async s=>mobile?$(s).tap():$(s).click()
 const until=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:60000})
 const wait=async()=>until(()=>!__guide.view.tween&&!__guide.assets.pendingView&&!__guide.view.daylight.duration)
 const pose=()=>p.evaluate(()=>{const v=__guide.view;return [...v.camera.position.toArray(),...v.controls.target.toArray(),v.camera.zoom]})
 p.on('console',m=>{if(m.type()==='error')stats.errors.push(m.text().slice(0,1000))})
 p.on('pageerror',e=>stats.errors.push(e.stack))
 p.on('response',r=>{if(r.status()>=400)stats.bad.push([r.url(),r.status()])})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))stats.external.push(r.url())})
 const capture=async name=>{
  const bad=await p.evaluate(()=>{
   const root=document.querySelector('dialog[open]')||document
   const failures=[]
   if(document.documentElement.scrollWidth>innerWidth)failures.push('overflow')
   for(const el of root.querySelectorAll('button,select,input')){
    const r=el.getBoundingClientRect()
    if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden')continue
    if(r.width<43.99||r.height<43.99)failures.push([el.id||el.textContent,r.width,r.height])
    if(el.closest('#rail,#hours,#viewnav')&&(r.x<0||r.right>innerWidth||r.bottom>innerHeight||r.y<0||
     !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))))failures.push('covered: '+(el.id||el.textContent))
   }
   return failures
  })
  await p.screenshot({path:dir+'/'+id+'-'+name+'.jpg',quality:94})
  assert.deepEqual(bad,[],name+' '+JSON.stringify(bad))
  stats.captures.push(name);save()
 }
 const measure=async motion=>p.evaluate(async motion=>{
  const v=__guide.view,now=()=>performance.now()
  const frames=[]
  // Count actual main-camera draws, excluding the mirrored passes.
  const draw=v.renderer.render
  v.renderer.render=function(scene,cam){
   const result=draw.call(this,scene,cam)
   if(cam===v.camera)frames.push(now())
   return result
  }
  if(motion)v.tweenCamera(v.camera.position.clone().addScalar(-275),v.controls.target,3350)
  await new Promise(r=>setTimeout(r,3000))
  v.renderer.render=draw
  const deltas=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b)
  return {draws:frames.length,ms:Math.round(frames.at(-1)-frames[0]),fps:+(1000*deltas.length/(frames.at(-1)-frames[0])).toFixed(1),
   p95ms:+deltas[Math.floor(deltas.length*.95)].toFixed(1),calls:v.renderer.info.render.calls,triangles:v.renderer.info.render.triangles}
 },motion)
 try{
  await p.goto(url)
  await until(()=>window.__guide?.view?.region?.ready&&__guide.view.basin?.ready&&getComputedStyle(document.querySelector('#boot')).visibility==='hidden')
  Object.assign(stats,await p.evaluate(async()=>{
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const v=__guide.view,gl=v.renderer.getContext()
   gl.finish()
   return {loadedMs:Math.round(performance.now()),renderer:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    trees:v.region.woods.count,buildings:v.region.buildings,transfer:performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)}
  }))
  assert.equal(stats.buildings,25250)
  stats.lake=await measure(false)
  await capture('noon')
  stats.motion=await measure(true)
  console.log(id,stats.loadedMs,stats.lake.fps,stats.motion.fps)
  await wait()
  await click('#btn-north');await wait()
  for(const hour of ['dawn','dusk','rain','night']){
   await click('[data-hour='+hour+']')
   await until(hour=>__guide.view.daylight.id===hour&&!__guide.view.daylight.duration,hour)
   await capture(hour)
  }
  await p.reload()
  await until(()=>window.__guide?.view?.basin?.ready&&__guide.view.daylight.id==='night')
  assert.equal(await $('[data-hour=night]').getAttribute('aria-pressed'),'true')
  await click('[data-hour=auto]');await wait()
  const high=await p.evaluate(()=>__guide.high)
  await click('#quality');assert.equal(await p.evaluate(()=>__guide.high),!high)
  await click('#quality')
  await click('#bird');await wait()
  await click('#north3d');await wait()
  assert.ok(await p.evaluate(()=>Math.abs(__guide.view.controls.getAzimuthalAngle())<1e-5))
  await click('#orbit');await wait()
  const from=await pose()
  await capture('orbit')
  await click('#map-open')
  await p.keyboard.press('Shift+Tab')
  assert.ok(await p.evaluate(()=>document.activeElement.matches('#marks button:last-child')))
  await p.keyboard.press('Tab')
  assert.ok(await $('#map-close:focus').count())
  await p.keyboard.press('Escape');await until(()=>document.activeElement.id==='map-open')
  await click('#map-open')
  for(const [i,count]of [28,5,8,3,2,10].entries()){
   await click('#categories button:nth-child('+(i+1)+')')
   assert.equal(await $('#map-list button').count(),count)
  }
  await $('#map-list button').nth(6).focus()
  assert.ok((await $('#chart .trace').getAttribute('d')).length>10)
  await capture('atlas')
  await $('#query').fill('湖滨上岛')
  assert.equal(await $('#map-list button').count(),1)
  await click('#map-list button');await wait()
  assert.ok(await p.evaluate(()=>!document.querySelector('#atlas').open&&__guide.spot==='san'&&__guide.route===0))
  await click('#map-back');await wait()
  const restored=await pose()
  stats.poseDelta=Math.max(...from.map((x,i)=>Math.abs(x-restored[i])))
  assert.ok(stats.poseDelta<1e-5)
  await click('#map-open');await $('#query').fill('雷峰夕照')
  await click('#marks button:first-child');await wait()
  assert.ok(await p.evaluate(()=>__guide.spot==='lei'&&__guide.assets.ready))
  await capture('lei')
  await click('#map-back');await wait()
  await click('#cruise');await until(()=>__guide.trip.playing)
  await p.keyboard.press('Escape')
  assert.ok(await p.evaluate(()=>!__guide.trip.playing&&!__guide.view.tween))
  await click('#cruise')
  await p.mouse.move(width/2,height/2);await p.mouse.down();await p.mouse.move(width/2-45,height/2+22,{steps:4});await p.mouse.up()
  assert.ok(await p.evaluate(()=>!__guide.trip.playing&&__guide.view.controls.enabled))
  await click('#cruise');await click('[data-hour=noon]')
  assert.ok(await p.evaluate(()=>!__guide.trip.playing))
  await click('#shore');await wait()
  assert.ok(await p.evaluate(()=>__guide.assets.key==='258'&&__guide.assets.ready))
  await capture('duan')
  for(const [loc,name]of [['duan/390','baidi'],['san/760','san']]){
   await p.evaluate(path=>location.hash=path,loc)
   await until(key=>__guide.assets.key===key&&__guide.assets.ready&&!__guide.view.tween,loc.split('/')[1])
   if(name==='baidi'){
    const chains=await p.evaluate(()=>{
     const a=__guide.assets
     return [29,46].map(id=>{
      const strips=a.active.root.children.filter(m=>m.userData.original===id)
      return [strips.length,strips.reduce((n,m)=>n+m.geometry.index.count,0)/3,a.model.src[id].t]
     })
    })
    stats.chains=chains
    for(const [count,got,expected] of chains){assert.ok(count>1);assert.equal(got,expected)}
   }
   await capture(name)
  }
  assert.deepEqual([...stats.bad,...stats.external,...stats.errors],[])
  stats.pass=true;console.log(id,'PASS')
 }catch(e){
  stats.failure=e.stack;console.log(id,stats.failure.slice(0,600),stats.errors.slice(0,1))
  await p.screenshot({path:dir+'/'+id+'-failure.jpg'}).catch(()=>{})
  process.exitCode=1
 }finally{save();await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{for(const [w,h]of sizes)if(process.argv.length===2||process.argv.includes(String(h)))await visit(b,w,h)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
