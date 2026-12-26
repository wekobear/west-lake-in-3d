// Full-motion runs use the real WebGL buffer, and only the loopback guide server.
const assert = require('node:assert/strict')
const {chromium} = require('playwright')
const fs = require('node:fs')
const {url} = require('./preview.cjs')
const dir = 'scratch/v021'
fs.mkdirSync(dir,{recursive:true})
const ids = ['duan','su','lei','san','ping','qu','hua','liu','shuang','nan']
const sizes = [[390,568],[390,844],[1440,900],[1920,1080]]
const args = ['--use-gl=angle','--use-angle=metal','--enable-gpu']
const output = id=>(process.env.XH_EVIDENCE || '/tmp')+'/xihu-v021-'+id+'.png'
function measure() {
  const ui = __guide.view.song.ui, root = ui.element.shadowRoot
  const rect = el => el.getBoundingClientRect()
  const issues = []
  const nodes = [...root.querySelectorAll('button,input')].filter(el => el.getClientRects().length)
  const label = el => el.id || el.getAttribute('aria-label') || el.innerText
  let min = Infinity, hits = 0
  if (document.documentElement.scrollWidth > innerWidth || scrollX || scrollY ||
      ui.element.scrollWidth > innerWidth) issues.push('viewport overflow')
  const overlap = (a,b) => Math.min(a.right,b.right) - Math.max(a.left,b.left) > .01 &&
    Math.min(a.bottom,b.bottom) - Math.max(a.top,b.top) > .01
  const boxes = []
  for (const el of nodes) {
    const r = rect(el), clip = el.closest('.strip,.settings')
    min = Math.min(min,r.width,r.height)
    if (r.width < 44 || r.height < 44) issues.push('size ' + label(el) + ' ' + r.width + 'x' + r.height)
    const v = clip ? rect(clip) : {left:0,top:0,right:innerWidth,bottom:innerHeight}
    const area = {left:Math.max(v.left,r.left),top:Math.max(v.top,r.top),
      right:Math.min(v.right,r.right),bottom:Math.min(v.bottom,r.bottom)}
    if (area.left >= area.right || area.top >= area.bottom) continue
    for (const [b,name] of boxes) if (overlap(area,b)) issues.push('overlap ' + name + ' ' + label(el))
    boxes.push([area,label(el)])
    if (Math.abs(area.right-area.left-r.width) > .5 || Math.abs(area.bottom-area.top-r.height) > .5) {
      if (!clip) issues.push('clipped ' + label(el))
      continue
    }
    const x = r.x + r.width/2, y = r.y + r.height/2
    for (let a=0; a<=16; a++) {
      const radius = a===16 ? 0 : 21.9
      const hit = root.elementFromPoint(x+radius*Math.cos(a*Math.PI/8),y+radius*Math.sin(a*Math.PI/8))
      if (!el.contains(hit)) issues.push('hit ' + label(el) + ' ' + a + ' ' + hit?.tagName)
      hits++
    }
  }
  const covered = ['.mark','.top','.dock'].map(s => rect(root.querySelector(s)))
    .reduce((n,b) => n+b.width*b.height,0)
  return { min,hits, clear:100-100*covered/innerWidth/innerHeight,issues }
}

async function visit(browser,width,height) {
  const mobile=width<600, id=width+'x'+height
  const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile})
  const stats={id,errors:[],bad:[],external:[],min:Infinity,hits:0,layouts:[],scenes:[],seasons:{}}
  const log=()=>fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify(stats,null,2))
  const $=s=>p.locator('[data-song-cinema]').locator(s)
  const go=async s=>mobile?$(s).tap():$(s).click()
  const key=s=>p.keyboard.press(s)
  const until=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:30000})
  const wait=async()=>until(()=>!__guide.view.tween&&!__guide.view.song.change)
  const focus=async s=>assert.ok(await $(s).evaluate(el=>el===el.getRootNode().activeElement),'focus '+s)
  // Exercise native and shadow-root boundaries using real keyboard events.
  const wrap=async (first,last)=>{
    await first.focus()
    for(const [action,target] of [['Shift+Tab',last],['Tab',first]]) {
      await key(action)
      assert.ok(await target.evaluate(el=>document.hasFocus()&&el===el.getRootNode().activeElement),
        action+' should wrap to '+target)
    }
  }
  const check=async label=>{
    const m=await p.evaluate(measure)
    stats.min=Math.min(stats.min,m.min)
    stats.hits+=m.hits
    stats.layouts.push(label)
    stats.clear=+m.clear.toFixed(2)
    assert.deepEqual(m.issues,[],label+' '+JSON.stringify(m.issues.slice(0,3)))
  }
  p.on('console',m=>{if(['error','warning','warn'].includes(m.type()))stats.errors.push([m.type(),m.text().slice(0,450)])})
  p.on('pageerror',e=>stats.errors.push(['pageerror',e.stack]))
  p.on('response',r=>{if(r.status()>=400)stats.bad.push([r.status(),r.url()])})
  p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))stats.external.push(r.url())})
  p.setDefaultTimeout(12000)
  // Exercise transport failures on two devices, a timestamped provider fixture
  // on one, and the unmodified local server on desktop.
  if (height!==900) await p.route('**/weather.json',async route=>{
    if (height===568) return route.fulfill({json:{status:429}})
    if (height===844) {
      await new Promise(r=>setTimeout(r,4200))
      return route.fulfill({json:{status:0}}).catch(()=>{})
    }
    const day = await p.evaluate(async()=>{
      const api=await import('/modules/services/xihuApi/index.js')
      return api.getLightWindows(Date.now())
    })
    return route.fulfill({json:{status:200,data:{utc_offset_seconds:28800,current:{
      time:Math.floor(Date.now()/1000),temperature_2m:21.6,weather_code:61,wind_speed_10m:4,
      cloud_cover:69,visibility:2400,relative_humidity_2m:90,precipitation:.8},
      daily:{sunrise:[day.sunrise/1000],sunset:[day.sunset/1000]}}}})
  })
  try {
    await p.goto(url)
    await until(()=>window.__guide?.view?.song?.models.groups.has('lei') &&
      getComputedStyle(document.querySelector('#boot')).visibility==='hidden' &&
      getComputedStyle(document.querySelector('[data-song-cinema]')).visibility==='visible')
    Object.assign(stats,await p.evaluate(()=>{
      const v=__guide.view,s=v.song,gl=v.renderer.getContext()
      gl.finish()
      return {readyMs:Math.round(performance.now()),gpu:gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        files:Object.keys(__guide.assets.model.files).length,buildings:v.region.buildings,trees:v.region.trees,
        geometry:v.region.city.geometry.attributes.position.count,water:v.basin.surface.material.name,
        sky:s.sky.mesh.material.name,mirror:s.water.material.uniforms.useMirror.value,local:__guide.localWeather}
    }))
    assert.match(stats.gpu,/Metal.*M2 Pro/)
    assert.equal(stats.files,109)
    assert.equal(stats.buildings,25250)
    assert.ok(stats.geometry>100000 && stats.mirror && stats.local && stats.water==='WestLake.Water')
    // Wait for the opening title and the dock to reach their final bounds.
    await p.evaluate(async()=>Promise.all(__guide.view.song.ui.element.shadowRoot.getAnimations().map(a=>a.finished)))
    await check('home')
    assert.ok(stats.clear>=85,stats.clear+'% clear')
    console.log(id,'ready',stats.readyMs,'clear',stats.clear)
    if (height===900) await p.screenshot({path:output('sunset-desktop')})
    if (height===844) await p.screenshot({path:output('mobile')})
    await p.locator('#gl').focus()
    const order=['#weather','#save','#open','#tour','#view']
    for(const s of order) { await key('Tab');await focus(s) }
    for(const s of order.slice(0,-1).reverse()) { await key('Shift+Tab');await focus(s) }
    await key('Enter')
    await focus('#refresh')
    await check('sky')
    const t=Date.now()
    await go('#refresh')
    await until(()=>!__guide.view.song.ui.element.shadowRoot.querySelector('#refresh').hasAttribute('aria-busy'))
    stats.weather={elapsed:Date.now()-t,label:await $('#freshness').innerText(),source:await $('#source').innerText(),
      reason:await p.evaluate(()=>__guide.view.song.report?.reason),test:({568:'429',844:'hung',900:'upstream',1080:'fixture'})[height]}
    if (height===1080) assert.equal(stats.weather.label,'实时气象')
    if (height<900) assert.equal(stats.weather.label,'节气预设')
    if (height===844) assert.ok(stats.weather.elapsed>=3450&&stats.weather.elapsed<4150)
    if (height===568) assert.equal(stats.weather.reason,'http-429')
    await $('#refresh').focus()
    await key('Tab');await focus('#time')
    await key('End');assert.equal(await $('#readout').innerText(),'23:59')
    await key('Home');assert.equal(await $('#readout').innerText(),'00:00')
    const arc=await $('#time').boundingBox()
    const y=arc.y+arc.height/2
    if (mobile) {
      const cdp=await p.context().newCDPSession(p)
      for(let i=0;i<=8;i++) await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',
        touchPoints:[{x:arc.x+arc.width*(.1+.08*i),y}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    } else {
      await p.mouse.move(arc.x+10,y);await p.mouse.down()
      await p.mouse.move(arc.x+arc.width*.74,y,{steps:8});await p.mouse.up()
    }
    await wait()
    stats.minute=await p.evaluate(()=>__guide.view.song.minute)
    assert.ok(stats.minute>1000 && stats.minute<1150,'time drag '+stats.minute)
    const seasons=['rain','lotus','sunset','snow']
    const layers=['landmarks','buildings','routes','particles','depth']
    let last,first
    await $('#time').focus()
    for (const season of seasons) {
      const s='[data-season='+season+']'
      await key('Tab');await focus(s);await key('Space');await wait()
      const result=await p.evaluate(()=>{
        const v=__guide.view,s=v.song
        const c=document.createElement('canvas');c.width=42;c.height=26
        const ctx=c.getContext('2d')
        v.basin.paint(true)
        try{s.draw(performance.now());ctx.drawImage(v.canvas,0,0,c.width,c.height)}finally{v.basin.paint(false)}
        const pixels=[...ctx.getImageData(0,0,c.width,c.height).data].filter((_,i)=>i%4!==3)
        const sun=v.daylight.sunLamp
        return {pixels,count:s.particles.mesh.geometry.instanceCount,day:s.minute,
          angle:s.solar.altitudeDeg,dirError:s.air.uniforms.sunDirection.value.distanceTo(sun.position.clone().sub(sun.target.position).normalize())}
      })
      const {pixels,...data}=result
      first??=pixels
      const diff=(a,b)=>+(a.reduce((sum,n,i)=>sum+Math.abs(n-b[i]),0)/a.length).toFixed(2)
      if (last) {data.mad=diff(last,pixels);assert.ok(data.mad>6)}
      if (season==='snow') {data.fromRain=diff(first,pixels);assert.ok(data.fromRain>6)}
      assert.ok(data.count>0 && data.dirError<1e-6)
      stats.seasons[season]=data
      last=pixels
    }
    for (const layer of layers) {
      const s='[data-layer='+layer+']'
      await key('Tab');await focus(s)
      for (let i=0;i<2;i++) {
        await key('Space')
        const expected=await $(s).getAttribute('aria-checked')==='true'
        await until(([k,expected])=>{
          const v=__guide.view,s=v.song
          const on={landmarks:s.models.groups.get('lei').node.visible,buildings:v.region.city.visible,
            routes:s.trails?.visible && s.trails.children.length===6, particles:s.particles.mesh.visible,depth:s.layers.depth}
          return on[k]===expected
        },[layer,expected])
      }
    }
    await check('layers')
    stats.scroll=await $('.settings').evaluate(el=>{const before=el.scrollTop;el.scrollTop=0;return [before,el.scrollTop]})
    if(height===568)assert.ok(stats.scroll[0]>120&&stats.scroll[1]===0)
    await focus('[data-layer=depth]')
    for(const l of layers.slice(0,-1).reverse()){await key('Shift+Tab');await focus('[data-layer='+l+']')}
    await wrap($('#sky [data-close]'),$('[data-layer=depth]'))
    await key('Escape');await focus('#weather')
    await go('#open');await check('scroll')
    await wrap($('#prev'),$('[data-scene=nan]'))
    await $('[data-scene=duan]').focus()
    await key('End');await focus('[data-scene=nan]')
    await key('Shift+Tab');await focus('[data-scene=shuang]')
    await key('Home');await focus('[data-scene=duan]')
    await go('#read')
    await p.locator('#anthology').waitFor()
    const book=p.locator('#anthology[open]')
    const bookEdges=()=>wrap(book.locator('header button'),book.locator('footer a'))
    await bookEdges()
    const menus=p.locator('#anthology select')
    stats.volumes=[]
    for (let i=0;i<5;i++) {
      await menus.first().selectOption(String(i))
      stats.volumes.push(await menus.last().locator('option').count())
    }
    assert.deepEqual(stats.volumes,[10,31,36,52,16])
    await bookEdges() // no take button in the routes volume
    await key('Escape');await focus('#open')
    await go('#open');await go('#read')
    await p.locator('#inspect').click()
    const library=p.locator('#library[open]')
    await library.locator('.thumb-card').first().waitFor()
    await wrap(library.locator('form button'),library.locator('.lib-more'))
    await key('Escape');await focus('#open')
    await go('#view')
    await wrap($('[data-view=aerial]'),$('#home'))
    await key('Escape');await focus('#view')
    console.log(id,'weather',stats.weather,'camera / tour')
    for(const mode of ['boat','walk','aerial']) {
      await go('#view');await check('view '+mode);await go('[data-view='+mode+']')
      await wait()
      assert.equal(await p.evaluate(()=>__guide.view.song.mode),mode)
    }
    await go('#view');await go('#home');await wait()
    for(const name of ids) {
      if (name==='su'||name==='lei'||name==='san') {
        await go('#weather');await go('[data-season='+({su:'rain',lei:'sunset',san:'lotus'})[name]+']')
        await key('Escape')
      }
      await go('#open')
      const card=$('[data-scene='+name+']')
      await card.focus()
      await go('[data-scene='+name+']')
      await until(name=>{
        const v=__guide.view,s=v.song
        return s.current?.id===name&&!v.tween&&!s.change&&
          (!['duan','lei','su','ping','san'].includes(name)||s.models.groups.get(name)?.node.visible)
      },name)
      const state=await p.evaluate(()=>{
        const v=__guide.view,s=v.song
        const a=v.controls.target.clone().project(v.camera)
        const subject=s.models.groups.get(s.current.id)
        return {id:s.current.id,placed:subject?.placed,triangles:subject?.total,aim:v.controls.target.toArray(),
          center:Math.hypot(a.x,a.y),height:v.camera.position.y}
      })
      assert.ok(state.center<.0001&&state.height>1)
      stats.scenes.push(state)
      if (height===900 && name==='su')await p.screenshot({path:output('mist-desktop')})
      if (name==='lei') {
        // Select again to guarantee a fresh 5.2 s caption even on slow GPUs.
        await go('#open');await go('[data-scene=lei]')
        const selected=Date.now()
        await go('#open');await go('#read')
        assert.ok(await book.isVisible() && await $('.caption').isVisible())
        await key('Escape')
        stats.bookEscapeMs=Date.now()-selected
        assert.ok(stats.bookEscapeMs<5200 && await book.isHidden() && await $('.caption').isVisible())
        await focus('#open')
        await wait()
        const saved=p.waitForEvent('download')
        await go('#save')
        const png=await saved
        const path=height===900?output('postcard'):dir+'/'+id+'.png'
        await png.saveAs(path)
        stats.postcard=await p.evaluate(async bytes=>{
          const img=await createImageBitmap(new Blob([Uint8Array.fromBase64(bytes)],{type:'image/png'}))
          const c=document.createElement('canvas'); c.width=40;c.height=25
          const ctx=c.getContext('2d')
          ctx.drawImage(img,44,44,1572,922,0,0,40,25)
          const rgb=[...ctx.getImageData(0,0,40,25).data].filter((_,i)=>i%4!==3)
          return [img.width,img.height,Math.max(...rgb)-Math.min(...rgb)]
        },await fs.promises.readFile(path,'base64'))
        assert.deepEqual(stats.postcard.slice(0,2),[1920,1080])
        assert.ok(stats.postcard[2]>40)
      }
      log()
    }
    await go('#tour')
    await until(()=>__guide.view.song.current.id==='duan'&&!__guide.view.tween)
    await check('subtitle')
    assert.ok((await $('#essence').innerText()).length>5)
    await until(()=>__guide.view.song.current.id==='su'&&!__guide.view.tween)
    await go('#weather')
    await key('Escape');await focus('#weather')
    assert.equal(await $('#tour').getAttribute('aria-pressed'),'true')
    await key('Escape')
    assert.equal(await $('#tour').getAttribute('aria-pressed'),'false')
    assert.ok(await $('.caption').isHidden())
    assert.deepEqual(stats.errors,[])
    assert.deepEqual(stats.bad,[])
    assert.deepEqual(stats.external,[])
    stats.ok=true
    console.log('PASS',id,stats.min,stats.hits,stats.postcard)
  } finally {
    log()
    if (!stats.ok) {
      console.log(id,stats.layouts,stats.errors.slice(0,3),stats.bad.slice(0,2))
      await p.screenshot({path:dir+'/'+id+'-failed.png',timeout:3500}).catch(()=>{})
    }
    await p.close()
  }
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args})
 try {
   for(const [w,h] of sizes)if(!process.argv[2]||process.argv.slice(2).includes(String(h)))await visit(browser,w,h)
 } finally { await browser.close() }
})().catch(err=>{console.error(err);process.exitCode=1})
