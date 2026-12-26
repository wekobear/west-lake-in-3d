// Interaction, atmospheric contrast and cancellation regressions from the first review.
// B3 uses the full SVG hit scanner in panel.cjs. B7 runs in compare.py after both captures.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const {url}=require('./preview.cjs')
const dir='scratch/round1'
fs.mkdirSync(dir,{recursive:true})
const sizes=[[390,568],[390,844],[1440,900],[1920,1080]]
const report={exits:[],routes:[],contrast:[],takeovers:[],errors:[]}
const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2))
const shot=(p,file)=>p.screenshot({path:dir+'/'+file+'.png'})
async function open(b,width,height,live=false){
 const mobile=width===390
 const p=await b.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
  deviceScaleFactor:1,reducedMotion:live?'no-preference':'reduce'})
 if(live)await p.addInitScript(()=>{
  window.addEventListener('keydown',e=>{
   if(e.key==='Escape')window.escapeTime=performance.now()
  },true)
 })
 p.on('pageerror',e=>report.errors.push(e.stack))
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,800))})
 p.on('response',r=>{if(r.status()>=400)report.errors.push([r.url(),r.status()])})
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))report.errors.push(r.url())})
 p.on('popup',r=>report.errors.push('popup '+r.url()))
 await p.goto(url+'?classic=1')
 await p.waitForFunction(()=>window.__guide?.view?.basin?.ready&&__guide.view.region?.ready&&
   getComputedStyle(document.querySelector('#boot')).visibility==='hidden')
 return p
}

async function exitButton(p,height){
 await p.tap('#cruise')
 await p.waitForFunction(()=>__guide.trip.index===0&&__guide.trip.arrived)
 const result=await p.evaluate(()=>{
  window.warming=__guide.assets.staged.controller.signal
  if(warming.aborted||__guide.assets.active)throw Error('Unexpected initial warmup state')
  const btn=document.querySelector('#land'),r=btn.getBoundingClientRect()
  if(r.height<44||r.width<44||document.querySelector('#foot').getClientRects().length)throw Error('Exit layout')
  let hits=0
  for(let i=0;i<Math.floor(r.width);i++)for(let j=0;j<Math.floor(r.height);j++){
   if(document.elementFromPoint(r.x+i+.5,r.y+j+.5)!==btn)throw Error('Covered exit at '+[i,j])
   hits++
  }
  if(innerHeight===844&&document.elementFromPoint(270,765)!==btn)throw Error('Footer intercept')
  return {height:innerHeight,x:r.x+r.width/2,y:r.y+r.height/2,hits}
 })
 await shot(p,'exit-'+height)
 await p.touchscreen.tap(result.x,result.y)
 assert.ok(await p.evaluate(()=>!__guide.trip.playing&&!__guide.assets.staged&&warming.aborted&&document.querySelector('#chapter').hidden))
 report.exits.push(result)
}
async function enter(p,height){
 await p.click('#map-open')
 await p.fill('#query','从湖滨上岛')
 assert.equal(await p.locator('#map-list button').count(),1)
 await p.keyboard.press('Enter')
 await p.waitForFunction(()=>!__guide.view.tween)
 await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const state=await p.evaluate(()=>[location.hash,document.querySelector('#atlas').open,document.activeElement.id])
 assert.deepEqual(state,['#san/route1',false,'map-open'])
 report.routes.push({height,state})
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
}
// Read the final composited PNG, using a 2D canvas solely as a local decoder.
async function contrast(p,png,rect){
 return p.evaluate(async({data,rect})=>{
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
  const image=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
  const [x,y,x1,y1]=rect,w=x1-x,h=y1-y
  const ctx=new OffscreenCanvas(w,h).getContext('2d')
  ctx.drawImage(image,-x,-y);image.close()
  const rgba=ctx.getImageData(0,0,w,h).data,gray=[]
  for(let i=0;i<rgba.length;i+=4)gray.push(.2126*rgba[i]+.7152*rgba[i+1]+.0722*rgba[i+2])
  gray.sort((a,b)=>a-b)
  const q=f=>gray[Math.floor((gray.length-1)*f)]
  return {median:+q(.5).toFixed(2),range:+(q(.95)-q(.05)).toFixed(2)}
 },{data:png.toString('base64'),rect})
}
async function east(p,height){
 // Keep the 3D pins, toolbar and lower foreground out of the skyline crop.
 const rect=height===900?[970,240,1340,356]:[55,250,307,350]
 await p.click('#orbit')
 for(const hour of ['noon','dawn','rain']){
  await p.click('[data-hour='+hour+']')
  await p.waitForFunction(h=>!__guide.view.tween&&__guide.view.daylight.id===h&&!__guide.view.daylight.duration,hour)
  await p.waitForTimeout(250)
  const png=await shot(p,'after-'+height+'-'+hour)
  const sample=await contrast(p,png,rect)
  report.contrast.push({height,hour,rect,...sample})
  console.log('east',height,hour,sample.range)
  assert.ok(sample.range>=15,'flat skyline '+JSON.stringify(sample))
 }
}
async function drag(p,x1,y1,x2,y2){
 await p.mouse.move(x1,y1);await p.mouse.down()
 await p.mouse.move(x2,y2,{steps:5});await p.mouse.up()
 await p.waitForTimeout(1700)
}
async function tags(p){
 const check=async()=>{
  const shown=await p.evaluate(()=>{
   const obstacles=[...document.querySelectorAll('#rail,#viewnav,#brand,#hours,#spotnav,#foot,#foot a')].map(e=>e.getBoundingClientRect()).filter(r=>r.width&&r.height)
   return [...document.querySelectorAll('.spot-tag')].filter(el=>{
    const s=getComputedStyle(el)
    if(!+s.opacity||s.visibility==='hidden'){
     if(s.pointerEvents!=='none'||el.tabIndex!==-1)throw Error('Focusable hidden label')
     return false
    }
    const r=el.getBoundingClientRect()
    if(obstacles.some(b=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top))throw Error('Tag covered: '+el.textContent)
    return true
   }).map(el=>el.dataset.poi)
  })
  assert.ok(shown.length>0)
  return shown
 }
 const before=await check()
 await drag(p,140,293,203,314)
 const during=await check()
 await shot(p,'drag-844')
 await drag(p,203,314,140,293)
 const after=await check()
 report.tags={before,during,after}
 assert.ok(before.includes('su')&&!during.includes('su')&&after.includes('su'),JSON.stringify(report.tags))
}

async function interrupt(p,ms,method){
 await p.click('[data-hour=noon]')
 await p.evaluate(()=>{
  const chapter=document.querySelector('#chapter small')
  const observer=new MutationObserver(()=>{
   if(chapter.textContent!=='02 / 09')return
   window.leiStart=performance.now()
   observer.disconnect()
  })
  window.leiStart=window.escapeTime=null
  observer.observe(chapter,{childList:true})
 })
 await p.click('#cruise')
 // The two Esc samples run the entire opening. Shorten only the gesture repetitions.
 if(method!=='Escape')await p.evaluate(()=>__guide.trip.begin(1))
 await p.waitForFunction(()=>window.leiStart&&__guide.trip.index===1&&__guide.spot==='lei')
 const before=await p.evaluate(async ms=>{
  await new Promise(r=>setTimeout(r,Math.max(0,leiStart+ms-performance.now())))
  const {view:v,assets:a}=__guide
  window.inFlight=[a.approach,a.staged].filter(Boolean).map(job=>job.controller.signal)
  return {ticket:a.ticket,y:v.camera.position.y,pending:a.pendingView,at:performance.now()-leiStart,jobs:inFlight.length}
 },ms)
 assert.ok(before.y>1500&&before.pending)
 if(method==='Escape'){assert.equal(before.jobs,2);await p.keyboard.press('Escape')}
 if(method==='touch')await p.touchscreen.tap(108,381)
 if(method==='drag')await drag(p,120,294,168,307)
 if(method==='button')await p.click('#land')
 const verify=async()=>p.evaluate(ticket=>{
  const g=__guide,v=g.view,a=g.assets
  return !g.trip.playing&&!g.spot&&!location.hash&&!v.tween&&v.controls.enabled&&a.ticket>ticket&&
    !a.approach&&!a.staged&&inFlight.every(s=>s.aborted)&&!a.active&&!a.ready&&!a.pendingView&&!a.key&&!v.daylight.layer&&v.daylight.id==='noon'&&
    v.region.woods.visible&&v.region.woods.count===Math.round(v.region.trees*.62)&&v.region.city.visible&&v.camera.position.y>1500
 },before.ticket)
 assert.ok(await verify(),'immediate takeover')
 await p.waitForTimeout(method==='Escape'?4000:450)
 assert.ok(await verify(),'stale detail completion')
 const record={ms,method,at:Math.round(before.at),altitude:Math.round(before.y)}
 if(method==='Escape'){
  record.at=await p.evaluate(()=>Math.round(escapeTime-leiStart))
  assert.ok(Math.abs(record.at-ms)<150,'Missed high-altitude Esc window '+JSON.stringify(record))
  const file='esc-'+ms
  const frame=await shot(p,file)
  Object.assign(record,await contrast(p,frame,[45,150,314,703]))
  assert.ok(record.median<200&&record.range>45,JSON.stringify(record))
  await drag(p,140,293,190,311)
  assert.ok(await verify(),'drag after Esc')
  await shot(p,file+'-drag')
 }
 report.takeovers.push(record)
 console.log('takeover',record)
}
async function localTakeover(p){
 // During a chapter the hidden reading panel is built only on takeover.
 await p.click('#cruise')
 await p.waitForFunction(()=>__guide.trip.index===1&&__guide.trip.arrived&&__guide.assets.ready)
 await p.keyboard.press('Escape')
 const result=await p.evaluate(()=>{
  const {assets:a,trip,spot}=__guide
  return [spot,a.key,a.ready,!!a.active,!!(a.approach||a.staged||trip.playing),
   document.querySelector('#p-name').textContent,document.querySelector('#p-routes').children.length,
   document.querySelector('#lens').value,location.hash]
 })
 assert.deepEqual(result,['lei','home',true,true,false,'雷峰夕照',2,'home','#lei'])
 report.localTakeover=result
}
async function distanceGate(p){
 // End the tween without firing any cancellation event. Even a valid ticket
 // cannot mount a scene when the real camera never reached its destination.
 await p.evaluate(()=>__guide.go('lei'))
 await p.waitForFunction(()=>__guide.view.tween?.fromFov!=null)
 await p.evaluate(()=>{__guide.view.tween=null})
 await p.waitForFunction(()=>!__guide.assets.pendingView,null,{timeout:45000})
 assert.ok(await p.evaluate(()=>!__guide.spot&&!__guide.assets.active&&__guide.view.camera.position.y>1500))
 report.distanceGate=true
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  for(const [w,h] of sizes){
   const p=await open(b,w,h)
   if(w===390)await exitButton(p,h)
   if(h===844||h===900)await east(p,h)
   await enter(p,h)
   await p.close();assert.deepEqual(report.errors,[]);save()
   console.log(w,h,'PASS')
  }
  const p=await open(b,390,844,true)
  await tags(p);save()
  await p.evaluate(()=>{
   const {view:v,assets:a}=__guide,draw=v.renderer.render
   window.overviewFrames={high:0,incorrect:0}
   v.renderer.render=function(scene,cam){
    if(cam===v.camera&&cam.position.y>1500){
     overviewFrames.high++
     if(a.active||v.daylight.layer||!v.basin.active||!v.region.woods.visible)overviewFrames.incorrect++
    }
    return draw.call(this,scene,cam)
   }
  })
  for(const [ms,method] of [[350,'Escape'],[600,'Escape'],[450,'touch'],[450,'drag'],[450,'button']]){
   await interrupt(p,ms,method);save()
  }
  await distanceGate(p)
  await localTakeover(p)
  report.frames=await p.evaluate(()=>window.overviewFrames)
  assert.ok(report.frames.high>0&&report.frames.incorrect===0)
  assert.deepEqual(report.errors,[])
  report.pass=true
 }finally{save();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
