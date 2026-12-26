// Additional interaction and failure checks, separate from the clean network runs.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const url='http://127.0.0.1:5207/',dir='scratch/r63-compare/tour'
fs.mkdirSync(dir,{recursive:true})
async function main(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'no-preference'})
 const facts={errors:[],warnings:[],steps:[]}
 const log=step=>{facts.steps.push(step);console.log(step)}
 p.on('pageerror',e=>facts.errors.push(e.stack))
 p.on('console',m=>{if(m.type()==='warning')facts.warnings.push(m.text().slice(0,120));if(m.type()==='error')facts.errors.push(m.text().slice(0,300))})
 const wait=key=>p.waitForFunction(k=>window.__guide?.assets.ready&&__guide.assets.key===k&&!__guide.view.tween,key,{timeout:45000})
 const tap=s=>p.locator(s).tap()
 try{
  await p.goto(url+'#san/760')
  await wait('760')
  await p.waitForFunction(()=>__guide.assets.active.clock?.running&&__guide.view.daylight.duration===0)
  await tap('#bridge-play')
  await tap('[data-hour=dusk]')
  const samples=await p.evaluate(async()=>{
   const samples=[]
   do{
    await new Promise(r=>requestAnimationFrame(r))
    const v=__guide.view
    samples.push([performance.now(),v.daylight.sunLamp.color.g,v.daylight.sunLamp.position.y])
   }while(__guide.view.daylight.duration&&samples.length<180)
   return samples
  })
  assert.ok(new Set(samples.map(x=>x[1])).size>=3)
  assert.ok(Math.abs(samples.at(-1)[1]-.49)<1e-5)
  facts.transition=samples
  log('normal motion + intermediate light samples '+samples.length)
  const client=await p.context().newCDPSession(p)
  const gesture=async points=>{
   const send=(type,xy)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:xy.map(([x,y],id)=>({x,y,id}))})
   for(let i=0;i<points.length;i++)await send(i?'touchMove':'touchStart',points[i])
   await send('touchEnd',[])
   await p.waitForTimeout(220)
  }
  const pose=()=>p.evaluate(()=>{const {camera:c,controls:k}=__guide.view;return[c.position.x,c.position.distanceTo(k.target)]})
  const start=await pose()
  await gesture([[[145,161]],[[163,164]],[[184,165]],[[194,165]]])
  const drag=await pose()
  await gesture([[[111,170],[263,170]],[[95,170],[278,170]],[[77,170],[295,170]]])
  const pinch=await pose()
  assert.ok(Math.abs(start[0]-drag[0])>.01&&Math.abs(pinch[1]-drag[1])>.01)
  assert.ok(await p.locator('#part-pop').isHidden())
  log('touch drag + pinch, no false selection')
  await p.setViewportSize({width:844,height:390})
  await p.waitForFunction(()=>Math.abs(__guide.view.camera.aspect-__guide.view.canvas.clientWidth/__guide.view.canvas.clientHeight)<.001&&innerWidth===844)
  await p.screenshot({path:dir+'/landscape.png'})
  await p.setViewportSize({width:390,height:844})
  await p.evaluate(()=>location.hash='duan/mesh-12745')
  await wait('item')
  assert.equal((await p.locator('#part-size').innerText()),'全件')
  await tap('#part-size');await wait('item')
  assert.equal((await p.locator('#part-size').innerText()),'局部')
  await tap('#together');await wait('home')
  log('landscape, mesh hash, full object and return')
  await p.route('**/detail/04-*.glb',route=>route.request().headers().range?
   route.fulfill({status:200,body:'range unsupported'}):route.continue())
  await p.goto(url+'#duan/B5');await wait('B5')
  assert.ok(facts.warnings.some(t=>t.includes('未提供局部分段')))
  log('HTTP 200 instead of 206 falls back to simplified branches')
  await p.unroute('**/detail/04-*.glb')
  await p.route('**/detail/models.json',route=>route.fulfill({status:200,body:'{}'}))
  await p.goto(url+'?fixture=manifest#duan/390');await p.locator('#retry-detail').waitFor()
  await p.unroute('**/detail/models.json')
  await tap('#retry-detail');await wait('390')
  log('invalid manifest recovered with retry')
  await p.route('**/lake.glb',route=>route.fulfill({status:200,body:'invalid glb'}))
  await p.goto(url+'?fixture=overview#ping/route1')
  await p.waitForFunction(()=>window.__guide?.mode==='flat'&&__guide.route===0)
  await tap('#to-routes')
  assert.equal(await p.locator('.route-item').count(),2)
  log('invalid overview falls back to flat routes')
  assert.deepEqual(facts.errors,[]);facts.pass=true
 }finally{
  fs.writeFileSync(dir+'/motion.json',JSON.stringify(facts,null,2))
  await browser.close()
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
