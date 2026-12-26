// Use a real browser layout with synthetic cutout insets. A WebKit viewport
// exercises the iOS layout but does not provide a hardware keyboard or notch.
const {chromium,webkit,devices}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {url}=require('./preview.cjs')
const proof=process.env.XH_EVIDENCE
if(proof)fs.mkdirSync(proof,{recursive:true})

function measure({expected,insets}){
 const {top,bottom,left,right}=insets
 const root=document.querySelector('[data-song-cinema]').shadowRoot
 const get=s=>root.querySelector(s)
 const modal=document.querySelector('dialog:modal')
 const errors=[]
 const active=el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible'
 const box=el=>el.getBoundingClientRect()
 const clash=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
 const visibleTop=visualViewport.offsetTop
 const floor=visibleTop+visualViewport.height-bottom
 const bounds=(el,key)=>{
  const r=box(el)
  if(r.x<left-1||r.right>innerWidth-right+1||r.y<visibleTop+top-1||r.bottom>floor+1)errors.push(key+' outside safe area')
  if(el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)errors.push(key+' cropped')
 }
 if(document.documentElement.scrollWidth>innerWidth||root.host.scrollWidth>innerWidth||scrollX)errors.push('horizontal overflow')
 const panels=[...root.querySelectorAll('.sheet,.caption')].filter(active)
 if(panels.length>1)errors.push('stacked sheets')
 const panel=modal||panels[0]
 const notice=get('.notice')
 if(active(notice)){
  bounds(notice,'notice')
  if(panel&&clash(box(notice),box(panel)))errors.push('notice covers panel')
 }
 if((panel?.id||panel?.classList[0]||'dock')!==expected)errors.push('expected '+expected)
 const dock=box(get('.dock'))
 const mark=box(get('.mark')),topGap=box(get('.top')).left-mark.right
 if(!modal){
  if(topGap<12)errors.push('title gap '+topGap)
  if(!panel&&!active(get('.mark')))errors.push('missing title')
  if(innerWidth<=768||innerHeight<=510){
   if(active(get('.sun-times'))||active(get('#save span'))||active(get('#play-label span')))errors.push('desktop controls on phone')
  }
  if(dock.left<12+left||innerWidth-dock.right<12+right)errors.push('dock too wide')
  bounds(get('.dock'),'dock')
  bounds(get('.top'),'top')
  if(Math.abs(dock.x+dock.right-innerWidth)>1||floor-dock.bottom<9)errors.push('dock insets')
  for(const s of ['#open','#tour','#view']){
   const button=get(s),b=box(button)
   if(button.scrollWidth>b.width+1||button.scrollHeight>b.height+1)errors.push(s+' overflow')
   for(const part of button.children){
    const r=box(part)
    if(r.left<b.left-1||r.right>b.right+1||Math.abs((r.top+r.bottom-b.top-b.bottom)/2)>1)errors.push(s+' alignment')
   }
   const range=document.createRange()
   range.selectNodeContents(button.lastElementChild.tagName.toLowerCase()==='span'?button.lastElementChild:button.querySelector('span'))
   if(new Set([...range.getClientRects()].filter(r=>r.width).map(r=>Math.round(r.y))).size!==1)errors.push(s+' text wrapped')
  }
  if(panel){
   const r=box(panel)
   if(dock.top-r.bottom<8||r.top-box(get('.top')).bottom<8)errors.push('panel gap')
   if(active(get('.mark'))&&clash(r,box(get('.mark'))))errors.push('title overlap')
  }
 }
 if(panel)bounds(panel,expected)
 const surface=modal||root,rects=[]
 let min=Infinity
 for(const el of surface.querySelectorAll('button,input,select,a[href]')){
  if(!active(el))continue
  const r=box(el),clip=el.closest('.strip,.settings,#lib-results,#lib-gallery')
  min=Math.min(min,r.width,r.height)
  if(clip){
   const c=box(clip)
   if(r.left<c.left-1||r.right>c.right+1||r.top<c.top-1||r.bottom>c.bottom+1)continue
  }
  const id=el.id||el.getAttribute('aria-label')||el.innerText.slice(0,12)
  if(rects.some(other=>clash(other,r)))errors.push(id+' overlap')
  rects.push(r)
  if(!el.contains(el.getRootNode().elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push(id+' covered')
 }
 if(min<44)errors.push('touch target '+min)
 return {expected,min,targets:rects.length,topGap,left:dock.left,right:innerWidth-dock.right,gap:panel&&!modal?dock.top-box(panel).bottom:null,
  bottom:innerHeight-dock.bottom,width:dock.width,errors}
}

// A CDP gesture has to move the intended list without starting an orbit.
async function swipe(p,loc,horizontal){
 const {x,y,width,height}=await loc.boundingBox()
 const camera=()=>p.evaluate(()=>{
  const v=__guide.view
  return [...v.camera.position.toArray(),...v.controls.target.toArray()].map(n=>n.toFixed(5))
 })
 const start=await camera()
 const session=await p.context().newCDPSession(p)
 try{
  for(let i=0;i<=10;i++){
   const ratio=.83-i*.065
   const point=horizontal?{x:x+width*ratio,y:y+height/2}:{x:x+8,y:y+height*ratio}
   await session.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[point]})
   await p.waitForTimeout(24)
  }
  await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 }finally{await session.detach()}
 await p.waitForTimeout(420)
 const scrolled=await loc.evaluate((el,x)=>x?el.scrollLeft:el.scrollTop,horizontal)
 assert.ok(scrolled>1,'gesture did not scroll the list')
 assert.deepEqual(await camera(),start,'gesture moved the 3D camera')
 assert.equal(await p.evaluate(()=>__guide.view.song.manual),false)
 return scrolled
}

// Playwright's macOS WebKit does not implement iOS Dynamic Type. Scale
// actual label fonts, then check the measured glyph run grew by 20%.
async function widthSweep(p){
 const results=[]
 for(const width of [320,344,345,360,375,380,381,390,414,430,640,660,661,768,769,800,900]){
  await p.setViewportSize({width,height:640})
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  for(const factor of [1,1.2]){
   const scale=await p.evaluate(factor=>{
    const root=document.querySelector('[data-song-cinema]').shadowRoot
    const labels=[...root.querySelectorAll('.mark strong,.mark span,#condition,#freshness,#temp,.sun-times,#save span,#open span,#view span,#play-label')]
    for(const el of labels)el.style.removeProperty('font-size')
    const text=root.querySelector('#open span')
    const before=text.getBoundingClientRect().width
    if(factor!==1)for(const el of labels)el.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*factor+'px'
    return text.getBoundingClientRect().width/before
   },factor)
   assert.ok(Math.abs(scale-factor)<.02,'font scale '+scale)
   const layout=await p.evaluate(measure,{expected:'dock',insets:{top:0,right:0,bottom:0,left:0}})
   results.push({viewport:width,scale,...layout})
   assert.deepEqual(layout.errors,[],JSON.stringify(results.at(-1)))
  }
 }
 return results
}

async function visit(browser,kind,width,height){
 const pro=kind==='iphone',ios=kind!=='chromium',mobile=width<1000,id=kind+'-'+width+'x'+height
 const profile=mobile?devices[pro?'iPhone 13 Pro':ios?'iPhone 13':'Pixel 7']:{}
 const screen=pro&&width===390?{width,height:844}:{width,height}
 const p=await browser.newPage({...profile,viewport:{width,height},screen,deviceScaleFactor:pro?3:1})
 const result={id,states:[],errors:[]},revisions=new Map()
 p.setDefaultTimeout(16000)
 const $=s=>p.locator('[data-song-cinema]').locator(s)
 const click=async loc=>mobile?loc.tap():loc.click()
 const go=s=>click($(s))
 const pause=async()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 const browserBars=pro&&width===390&&height<844
 const insets={bottom:mobile&&!browserBars?34:0,top:ios&&!browserBars&&height!==390?width===375?20:47:0,left:height===390?47:0,right:height===390?47:0}
 const check=async expected=>{
  await p.evaluate(()=>Promise.allSettled(document.querySelector('[data-song-cinema]').shadowRoot.getAnimations().map(a=>a.finished)))
  await pause()
  const state=await p.evaluate(measure,{expected,insets})
  result.states.push(state)
  assert.deepEqual(state.errors,[],id+' '+JSON.stringify(state))
 }
 const shot=async name=>{
  if(pro&&proof&&height===844)await p.screenshot({path:proof+'/xihu-v021-iphone13pro-'+({dock:'home','scenic-open':'scenic'}[name]||name)+'.png'})
  if(!pro&&proof&&width===390&&height===844)await p.screenshot({path:proof+'/'+kind+'-'+name+'.png'})
 }
 p.on('console',m=>{if(['warning','error'].includes(m.type()))result.errors.push(m.text().slice(0,170))})
 p.on('pageerror',e=>result.errors.push(String(e)))
 p.on('response',r=>{
  if(r.status()>=400)result.errors.push([r.url(),r.status()])
  const asset=new URL(r.url())
  if(pro&&/\.(css|js)$/.test(asset.pathname)){
   revisions.set(asset.pathname,asset.searchParams.get('v'))
   if(r.status()!==200||!r.headers()['cache-control']?.includes('no-store'))result.errors.push('cached '+asset.pathname)
  }
 })
 try{
  await p.goto(url)
  await p.evaluate(values=>{
   for(const [key,value] of Object.entries(values))document.documentElement.style.setProperty('--safe-'+key,value+'px')
  },insets)
  await p.waitForFunction(()=>window.__guide?.view?.song?.models.groups.has('lei')&&
    getComputedStyle(document.querySelector('#boot')).visibility==='hidden')
  result.gpu=await p.evaluate(()=>{
   const gl=__guide.view.renderer.getContext()
   return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  if(!ios)assert.match(result.gpu,/Metal.*M2 Pro/)
  await check('dock');await shot('dock')
  await go('#open');await check('scenery');await shot('scenic-open')
  if(mobile&&!ios)result.horizontalSwipe=await swipe(p,$('.strip'),true)
  if(ios){
   await go('#next')
   await p.waitForFunction(()=>document.querySelector('[data-song-cinema]').shadowRoot.querySelector('.strip').scrollLeft>100)
  }
  await go('#view');await check('lenses')
  await go('#weather');await check('sky');await shot('weather')
  if(mobile){
   if(!ios&&await $('.settings').evaluate(el=>el.scrollHeight>el.clientHeight+1)){
    result.verticalSwipe=await swipe(p,$('.settings'),false)
   }
   await p.setViewportSize({width,height:height-48});await p.waitForTimeout(240);await check('sky')
   await p.setViewportSize({width,height});await p.waitForTimeout(240);await check('sky')
  }
  await go('#open');await check('scenery')
  await go('#open');await go('#tour')
  await p.waitForFunction(()=>__guide.view.song.current?.id==='duan'&&!__guide.view.tween)
  await check('caption');await shot('tour')
  if(height===390){
   const [download]=await Promise.all([p.waitForEvent('download'),go('#save')])
   assert.equal(await download.failure(),null)
   await $('.notice').waitFor();await check('caption')
  }
  await go('#view');await check('lenses')
  await go('#view');await check('caption')
  await go('#tour');await check('dock')
  await go('#open');await go('#read');await check('anthology')
  await click(p.locator('#inspect'));await p.locator('#library .thumb-card').first().waitFor();await check('library')
  if(mobile&&!ios)result.librarySwipe=await swipe(p,p.locator('#lib-gallery'),false)
  if(mobile&&height>500){
   await p.locator('#search').fill('白堤')
   // Simulate keyboard panning while keeping layout viewport dimensions fixed.
   await p.evaluate(()=>{
    Object.defineProperties(visualViewport,{height:{configurable:true,value:350},offsetTop:{configurable:true,value:24}})
    visualViewport.dispatchEvent(new Event('resize'))
    visualViewport.dispatchEvent(new Event('scroll'))
   })
   await check('library')
   await p.evaluate(()=>{
    delete visualViewport.height;delete visualViewport.offsetTop
    visualViewport.dispatchEvent(new Event('resize'))
   })
   await check('library')
  }
  await click(p.locator('#library form button'))
  await check('dock')
  if(pro){
   assert.equal(await p.evaluate(()=>devicePixelRatio),3)
   if(height===664)result.widths=await widthSweep(p)
   result.revision=revisions.get('/app.js')
   assert.ok(result.revision&&revisions.has('/modules/ui/songCinema/song.css'))
   for(const [path,revision] of revisions)assert.equal(revision,result.revision,path)
  }
  assert.deepEqual(result.errors,[])
  console.log('PASS',id,result.states.length,result.gpu)
 }catch(e){
  result.failure=String(e)
  if(proof)await p.screenshot({path:proof+'/'+id+'-error.png'}).catch(()=>{})
  throw e
 }finally{
  if(proof)fs.writeFileSync(proof+'/'+id+'.json',JSON.stringify(result,null,2))
  await p.close()
 }
}
;(async()=>{
 for(const [kind,sizes] of [['iphone',[[390,844],[390,664],[844,390]]],['webkit',[[375,667],[390,844]]],['chromium',[[360,640],[390,568],[390,844],[414,896],[844,390],[1440,900],[1920,1080]]]]){
  if(process.argv[2]&&kind!==process.argv[2])continue
  const b=kind!=='chromium'?await webkit.launch():await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--enable-gpu']})
  try{
   for(const [w,h] of sizes){
    if(process.argv[3]&&Number(process.argv[3])!==h)continue
    try{await visit(b,kind,w,h)}catch(e){console.error(e);process.exitCode=1}
   }
  }finally{await b.close()}
 }
})()
