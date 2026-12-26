// Panel dismissal, first read after changing spots and the SVG route hit area.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {url,dir}=require('./preview.cjs')

const sizes=[[390,568],[390,844],[1440,900],[1920,1080]]
const report={focus:[],reading:[],disks:[],taps:[],spots:[],errors:[]}
const repro={'568-ping-1':[273,194],'844-ping-1':[327,280],'844-duan-2':[317,201]}
const nav=spot=>'#spotnav [data-spot="'+spot+'"]'

async function checkFocus(p,activate,context,mobile){
 for(const [spot,next] of [['duan','ping'],['ping','su']]){
  for(const action of mobile?['Escape']:['Escape','click','Enter']){
   await activate(nav(spot))
   await activate('#to-routes')
   await p.keyboard.press('Enter')
   assert.ok(await p.evaluate(()=>__guide.route===0&&document.activeElement.matches('#panel .route-item.sel')))
   if(action==='Escape')await p.keyboard.press('Escape')
   else if(action==='click')await p.locator('#panel-close').click()
   else await p.locator('#panel-close').press('Enter')
   await p.locator('#panel').waitFor({state:'hidden'})
   await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)))
   const current=await p.evaluate(()=>document.activeElement.dataset.spot||document.activeElement.tagName)
   assert.equal(current,spot,context+' '+spot+' '+action)
   assert.ok(await p.locator(nav(spot)+':focus').isVisible())
   await p.keyboard.press('Tab')
   assert.ok(await p.locator(nav(next)+':focus').isVisible(),context+' Tab from '+spot)
   report.focus.push({context,action,current,next})
  }
 }
 // Closing by shortcut while focus is *outside* the panel must not steal it.
 await activate(nav('duan'))
 await p.locator('#btn-film').focus()
 await p.keyboard.press('Escape')
 assert.ok(await p.locator('#btn-film:focus').isVisible())
}

async function checkReading(p,activate,context){
 const body=p.locator('#panel-body')
 await activate(nav('duan'))
 await activate('#fold')
 const before=await body.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop})
 assert.ok(before>0)
 await activate(nav('ping'))
 assert.ok(await body.isHidden())
 assert.equal(await p.locator('#fold').innerText(),'读景')
 await activate('#fold')
 const after=await body.evaluate(el=>el.scrollTop)
 assert.ok(await body.isVisible())
 assert.equal(after,0,context+' read from start')
 // A second expansion of the same spot should preserve the reading position.
 const same=await body.evaluate(el=>{el.scrollTop=65;return el.scrollTop})
 await activate('#fold');await activate('#fold')
 assert.ok(same>0)
 assert.equal(await body.evaluate(el=>el.scrollTop),same)
 report.reading.push({context,before,after,same})
}

function scanDisk(spot){
 const g=spot?__guide.view.spotEls[spot]:document.querySelector('g.flat-spot.active')
 const r=g.querySelector('circle.hit').getBoundingClientRect()
 const labels=spot?[]:document.querySelectorAll('text.flat-end')
 if(!spot&&labels.length!==2)throw Error('Expected both route labels')
 for(const label of labels){
  const b=label.getBoundingClientRect()
  if(!b.width||getComputedStyle(label).pointerEvents!=='none')throw Error('Invalid route label')
  if(b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top)throw Error('Label on hit area: '+label.textContent)
 }
 const x=r.x+r.width/2,y=r.y+r.height/2
 let samples=0
 function hit(a,b){
  const el=document.elementFromPoint(a,b)
  if(el?.closest('g.flat-spot')!==g)throw Error('Miss at '+a+', '+b+' on '+el?.outerHTML.slice(0,90))
  samples++
 }
 hit(x,y)
 // Every integer CSS coordinate inside the disk, plus fractional edge points.
 for(let i=Math.ceil(x-22);i<=x+22;i++)for(let j=Math.ceil(y-22);j<=y+22;j++){
  if((i-x)**2+(j-y)**2<=22**2)hit(i,j)
 }
 for(let k=0;k<64;k++)hit(x+22*Math.cos(k*Math.PI/32),y+22*Math.sin(k*Math.PI/32))
 return {x,y,width:r.width,height:r.height,samples}
}

async function checkSpots(p,height){
 for(const id of ['ping','duan','su','san','lei']){
  await p.locator(nav(id)).tap()
  if(await p.locator('#panel.folded').count())await p.locator('#fold').tap()
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const visible=await p.evaluate(()=>{
   const svg=document.querySelector('#flat-svg').getBoundingClientRect(),names=[]
   for(const [id,g] of Object.entries(__guide.view.spotEls)){
    const box=g.getBoundingClientRect()
    if(!box.width){
     if(g.tabIndex!==-1||g.getAttribute('aria-hidden')!=='true')throw Error('Hidden Tab stop: '+id)
     continue
    }
    if(g.tabIndex!==0||g.getAttribute('aria-hidden')==='true'||box.left<svg.left||box.top<Math.max(svg.top,60)||
      box.right>svg.right||box.bottom>svg.bottom)throw Error('Clipped or unreachable: '+id)
    names.push(id)
   }
   return names
  })
  assert.ok(visible.includes(id))
  if(id==='ping'){
   assert.deepEqual(visible,['duan','ping'])
   await p.screenshot({path:dir+'/flat-ping-'+height+'.png'})
   await p.locator('g.flat-spot[tabindex="0"]').first().focus()
   await p.keyboard.press('Tab')
   assert.ok(await p.locator('g.flat-spot.active:focus').count())
   await p.keyboard.press('Tab')
   assert.equal(await p.locator('g.flat-spot:focus').count(),0)
  }
  for(const name of visible){
   const disk=await p.evaluate(scanDisk,name)
   assert.ok(disk.width>=44&&disk.height>=44)
   report.spots.push({viewportHeight:height,id,name,...disk})
  }
 }
}

async function checkRegions(p,height){
 for(const spot of ['duan','ping','su','san','lei'])for(const route of [1,2]){
  const key=[height,spot,route].join('-')
  const select=async()=>{
   await p.locator(nav(spot)).tap()
   await p.locator('#to-routes').tap()
   await p.locator('.route-item').nth(route-1).tap()
   await p.waitForFunction(([s,n])=>__guide.spot===s&&__guide.route===n-1,[spot,route])
  }
  await select()
  const disk=await p.evaluate(scanDisk)
  assert.ok(disk.width>=44&&disk.height>=44)
  report.disks.push({key,...disk})
  const tap=async (x,y)=>{
   await p.evaluate(([a,b])=>{
    const g=document.querySelector('g.flat-spot.active')
    if(document.elementFromPoint(a,b)?.closest('g.flat-spot')!==g)throw Error('Occluded target')
    window.spotEvents=[]
    for(const type of ['pointerdown','click']){
     document.addEventListener(type,e=>{
      if(e.target.closest('g.flat-spot')===g)window.spotEvents.push(e.type)
     },{once:true,capture:true})
    }
   },[x,y])
   await p.touchscreen.tap(x,y)
   assert.deepEqual(await p.evaluate(()=>[window.spotEvents,__guide.spot,__guide.route]),[['pointerdown','click'],spot,null],key)
   report.taps.push({key,x,y})
  }
  await tap(disk.x,disk.y)
  if(repro[key]){await select();await tap(...repro[key])}
 }
}

async function run(){
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  for(const [width,height] of sizes)for(const mode of ['flat','three']){
   const context=width+'x'+height+' '+mode,mobile=width===390
   const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
   p.on('pageerror',e=>report.errors.push(e.stack))
   p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
   p.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())})
   p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))report.errors.push(r.url())})
   await p.goto(url+(mode==='flat'?'?flat=1':''))
   await p.waitForFunction(m=>window.__guide?.mode===m&&document.querySelector('#boot.done'),mode)
   const activate=s=>mobile?p.locator(s).tap():p.locator(s).click()
   await checkFocus(p,activate,context,mobile)
   if(height===568)await checkReading(p,activate,context)
   if(mobile&&mode==='flat'){await checkSpots(p,height);await checkRegions(p,height)}
   await p.close()
   assert.deepEqual(report.errors,[])
   console.log(context,'PASS')
  }
  assert.equal(report.focus.length,32)
  assert.equal(report.reading.length,2)
  assert.equal(report.disks.length,20)
  assert.equal(report.taps.length,23)
  console.log(report.spots.length,'visible non-route spot targets,',report.spots.reduce((n,d)=>n+d.samples,0),'hits')
  console.log(report.focus.length,'restores + Tab,',report.disks.reduce((n,d)=>n+d.samples,0),'hits,',report.taps.length,'taps,',report.reading.length,'reading resets')
 }finally{
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(dir+'/panel.json',JSON.stringify(report,null,2))
  await browser.close()
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
