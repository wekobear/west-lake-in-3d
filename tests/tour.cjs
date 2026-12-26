// Standalone Playwright runner. Use desktop Chrome for H.264 and a WebGL2 GPU.
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs')
const url='http://127.0.0.1:5207/',dir='scratch/r63-compare/tour'
fs.mkdirSync(dir,{recursive:true})
const sizes=[[390,568],[390,844],[1440,900],[1920,1080]]
async function visit(browser,width,height){
 const touch=width===390,id=width+'x'+height
 const p=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'})
 p.setDefaultTimeout(15000)
 const report={id,touch,errors:[],warnings:[],external:[],badStatus:[],checks:[],ranges:[],routes:[],film:[],timing:{},layout:{}}
 const save=()=>fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify(report,null,2))
 const check=s=>{report.checks.push(s);save();console.log(id,s)}
 p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,800));if(m.type()==='warning')report.warnings.push(m.text().slice(0,250))})
 p.on('pageerror',e=>report.errors.push(e.stack))
 p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))report.external.push(r.url())})
 p.on('response',r=>{if(r.status()>=400)report.badStatus.push([r.status(),r.url()])
  if(r.status()===206)report.ranges.push([r.url().split('/').pop(),r.headers()['content-range']])})
 const $=s=>p.locator(s),click=async s=>touch?$(s).tap():$(s).click()
 const snap=async name=>p.screenshot({path:dir+'/'+id+'-'+name+'.png'})
 const painted=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const wait=async key=>{
  await p.waitForFunction(k=>__guide.assets.lastError||__guide.assets.ready&&__guide.assets.key===k&&!__guide.view.tween,key,{timeout:60000})
  assert.equal(await p.evaluate(()=>__guide.assets.lastError??null),null)
  await painted()
 }
 const now=()=>p.evaluate(()=>Math.round(performance.now()))
 async function layout(tag){
  const result=await p.evaluate(()=>{
   const root=document.querySelector('dialog[open]')||document
   const list=[...root.querySelectorAll('button,select,input,a,[role=button]')].filter(el=>{
    const r=el.getBoundingClientRect(),s=getComputedStyle(el)
    return r.width&&r.height&&s.visibility!=='hidden'&&s.opacity!=='0'
   })
   const hit=[],boxes=[]
   for(const el of list){
    const r=el.getBoundingClientRect()
    const label=el.id||el.dataset.poi||el.textContent.trim().slice(0,12)
    if(r.width<43.99||r.height<43.99)hit.push([label,Math.round(r.width),Math.round(r.height)])
    if(el.closest('#viewnav,#hours,#spotnav,#lens-bar,.panel-head,.spot-tag')&&r.width&&r.height)boxes.push({label,r})
   }
   const overlaps=[]
   for(let i=0;i<boxes.length;i++){
    const {label:a,r:x}=boxes[i]
    if(x.left<-.5||x.right>innerWidth+.5||x.top<-.5||x.bottom>innerHeight+.5)overlaps.push('outside '+a)
    for(const {label:b,r:y} of boxes.slice(i+1)){
     if(Math.min(x.right,y.right)-Math.max(x.left,y.left)>1&&Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1)overlaps.push(a+' / '+b)
    }
   }
   const overflow=[document.documentElement,...document.querySelectorAll('dialog[open],#panel-body,#spotnav,#lens-bar,#lib-gallery,#lib-results')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>[el.id,el.scrollWidth,el.clientWidth])
   const c=document.querySelector('#gl')
   return {hit,overlaps,overflow,controls:list.length,canvas:[c.clientWidth,c.clientHeight]}
  })
  report.layout[tag]=result
  if(result.hit.length||result.overlaps.length||result.overflow.length)console.log('layout',tag,JSON.stringify(result))
 }
 const hash=async s=>p.evaluate(s=>location.hash=s,s)
 const pose=()=>p.evaluate(()=>{const v=__guide.view;return [...v.camera.position.toArray(),...v.controls.target.toArray(),v.camera.zoom,v.camera.aspect]})
 const accept=async()=>{
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.external,[]);assert.deepEqual(report.badStatus,[])
  for(const [k,r] of Object.entries(report.layout))for(const f of ['overflow','overlaps','hit'])assert.deepEqual(r[f],[],k+' '+f)
 }
 try{
  await p.goto(url)
  await p.waitForFunction(()=>window.__guide?.view?.basin?.ready&&document.querySelector('#boot.done'))
  await painted()
  report.timing.lake=await now()
  await layout('lake');await snap('lake');check('overview')
  await click('#walk-in');await layout('models')
  assert.equal(await $('#quick-lens option').count(),52)
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>!document.querySelector('dialog[open]'))
  for(const path of ['duan/B5','duan/390','ping/G4','san/760']){
   const start=await now(),key=path.split('/')[1]
   await hash(path);await wait(key);report.timing[key]=await now()-start
   await layout(key)
   if(key==='390'){
    await p.waitForFunction(()=>__guide.assets.active.clock?.bound)
    assert.equal(await p.evaluate(()=>__guide.assets.active.clock.running),false)
    await click('#bridge-play');await p.waitForFunction(()=>__guide.assets.active.clock.frame>0);await click('#bridge-play')
    await click('#show-still');await p.waitForFunction(()=>document.querySelector('#still[open] img')?.naturalWidth>0)
    await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='show-still')
    if(touch){
     const old=(await $('#gl').boundingBox()).height
     await click('#fold');await layout('fold')
     assert.ok(Math.abs((await $('#gl').boundingBox()).height-old)>80)
     if((await $('#fold').getAttribute('aria-expanded'))==='false')await click('#fold')
     await click('#to-sources')
     assert.ok(await p.evaluate(()=>document.activeElement.matches('.sources h3')))
    }
   }
   check(path)
  }
  for(const hour of ['dawn','dusk','noon','auto']){
   await click('[data-hour='+hour+']');await painted()
   assert.equal(await p.evaluate(()=>__guide.view.daylight.id),hour==='auto'?'noon':hour)
   assert.equal(await $('[data-hour='+hour+']').getAttribute('aria-pressed'),'true')
   if(hour!=='auto')await snap(hour)
  }
  check('hours and reduced motion')
  const before=await pose()
  if(touch){const r=await $('#gl').boundingBox();await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2)}
  else {await $('#gl').focus();await p.keyboard.press('Enter')}
  await $('#part-pop').waitFor();await layout('pick')
  await click('#part-view');await wait('item');await layout('item')
  await click('#together');await wait('760')
  const after=await pose()
  report.poseDelta=Math.max(...before.map((x,i)=>Math.abs(x-after[i])))
  assert.ok(report.poseDelta<1e-5)
  await p.waitForFunction(()=>document.activeElement.id==='gl')
  check('pick and restore')
  await click('#btn-north');await painted()
  await click('#catalog');await $('#library[open] .thumb-card').first().waitFor();await layout('catalog')
  assert.match(await $('#lib-info').innerText(),/531/)
  await $('#library form button').focus();await p.keyboard.press('Shift+Tab')
  assert.equal(await p.evaluate(()=>document.activeElement.className),'lib-more')
  await p.keyboard.press('Tab');assert.ok(await p.evaluate(()=>document.activeElement.matches('#library form button')))
  await $('#search').fill('白堤');await click('#lib-objects');await $('#lib-results button').first().waitFor()
  await click('#lib-thumbs');await $('#lib-gallery button').first().waitFor()
  await p.keyboard.press('Escape')
  await p.waitForFunction(()=>document.activeElement.id==='catalog')
  await hash('catalog');await $('#library[open] .thumb-card').first().waitFor()
  await click('#library [data-mesh="293"]');await wait('item')
  await click('#together');await wait('home');check('catalog, search, focus loop, object')
  if(await $('body.fullmodel').count())await click('#expand')
  await hash('duan/258');await wait('258')
  await p.waitForFunction(()=>__guide.assets.active.clock?.bound)
  await layout('258');await snap('bridge')
  await click('#bridge-follow');await p.waitForFunction(()=>__guide.assets.followCtl.state?.frame>0)
  await layout('follow');await p.keyboard.press('Escape')
  assert.ok(await p.evaluate(()=>__guide.view.controls.enabled&&!__guide.assets.followCtl.state))
  check('bridge follow')
  await click('#btn-film');await $('#cinema[open]').waitFor();await layout('cinema')
  for(const [i,sec]of [0,12,18,21,27,35,43,49.5].entries()){
   await click('[data-scene="'+i+'"]')
   await p.waitForFunction(([n,t])=>{
    const v=document.querySelector('#cinema video')
    return v.readyState>=2&&!v.paused&&v.currentTime>=t&&v.currentTime<t+2&&document.querySelector('[data-scene][aria-current]')?.dataset.scene===String(n)
   },[i,sec])
   report.film.push(await $('#cinema video').evaluate(v=>v.currentTime))
  }
  await snap('film');await click('.cin-take')
  await p.waitForFunction(()=>document.querySelector('#cinema video').currentSrc.endsWith('bridge-r61.mp4')&&document.querySelector('#cinema video').readyState>=2)
  await layout('take');await click('.cin-compare');await p.waitForFunction(()=>document.querySelector('#cinema video').currentSrc.endsWith('bridge-r60.mp4'))
  await click('.cin-take');await p.waitForFunction(()=>document.querySelector('#cinema video').currentTime>=49.5)
  await p.keyboard.press('Escape');await p.waitForFunction(()=>document.activeElement.id==='btn-film');check('8 film chapters and bridge takes')
  for(const spot of ['su','lei','ping','san','duan']){
   await click('[data-spot='+spot+']');await wait('home')
   assert.equal(await p.evaluate(()=>__guide.spot),spot)
   await layout('home-'+spot)
   await click('#to-routes')
   for(const i of [0,1]){
    const route=$('.route-item').nth(i)
    await route.scrollIntoViewIfNeeded()
    if(touch)await route.tap();else await route.click()
    await p.waitForFunction(i=>__guide.route===i&&__guide.view.endLabels?.length===2&&!__guide.view.tween,i)
    await painted()
    const labels=await $('.endpoint-tag').allTextContents()
    report.routes.push([spot,i,labels])
    const clear=await p.evaluate(()=>{
     const [a,b]=[...document.querySelectorAll('.endpoint-tag')].map(e=>e.getBoundingClientRect())
     return [a,b].every(r=>r.top>=document.querySelector('#hours').getBoundingClientRect().bottom&&r.left>=0&&r.right<=innerWidth&&r.bottom<=document.querySelector('#gl').clientHeight)
      &&(a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left)
    })
    assert.ok(clear,spot+' '+i+' route labels')
    if(spot==='ping'&&i===1)await snap('route')
    assert.ok((await pose()).every(Number.isFinite))
   }
  }
  assert.equal(report.routes.filter(r=>r[2].join('').includes('平湖秋月北桥口')).length,3)
  check('5 spots 10 routes')
  await click('#btn-flat');await p.waitForFunction(()=>__guide.mode==='flat');await layout('flatRoute')
  await click('#btn-flat');await p.waitForFunction(()=>__guide.mode==='three'&&__guide.route===1)
  await p.goto(url+'?flat=1');await p.waitForFunction(()=>window.__guide?.mode==='flat')
  await layout('flat');await snap('flat')
  await click('[data-spot=ping]');await click('#to-routes')
  await $('.route-item').nth(1).click()
  assert.match((await $('.flat-end').allTextContents()).join(''),/平湖秋月北桥口/)
  await layout('flatDetails');await snap('flat-route')
  check('flat and GL return')
  await accept()
  report.pass=true;check('PASS')
 }catch(e){
  console.log(id,e.message.slice(0,500),e.stack.split('\n').find(s=>s.includes('tour.cjs')))
  report.failure=e.stack;await snap('failed').catch(()=>{});process.exitCode=1
 }finally{save();await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{for(const [w,h]of sizes)if(process.argv.length===2||process.argv.includes(String(h)))await visit(b,w,h)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
