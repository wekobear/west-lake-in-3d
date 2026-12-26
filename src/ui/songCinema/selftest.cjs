// Run with NODE_PATH pointing at Playwright as in tests/README.md. The server is loopback-only.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { chromium } = require('playwright')

const sizes = [[390,568],[390,844],[1440,900],[1920,1080]]
const ids = ['duan','su','lei','san','ping','qu','hua','liu','shuang','nan']
const vendor = path.resolve(__dirname, '../../../guide/vendor')
const proof = process.env.SONG_EVIDENCE
const lake = process.env.SONG_LAKE
const fixture = `<!DOCTYPE html>
<html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="icon" href="data:,"><style>
body{margin:0} main,canvas{width:100vw;height:100dvh;display:block}
button{font-size:72px;padding:5em} /* host styles must not leak */
</style><title>导览校验</title>
<script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>
<main><canvas tabindex="0" aria-label="湖面"></canvas></main>
<script type="module">
import * as THREE from 'three'
import { mountSongCinemaUI } from './mount.js'
const box = document.querySelector('main'), canvas = box.firstChild
const renderer = new THREE.WebGLRenderer({canvas, preserveDrawingBuffer:false})
renderer.setSize(innerWidth, innerHeight, false)
const camera = new THREE.PerspectiveCamera(46,innerWidth/innerHeight,1,16000)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x669b98)
camera.position.set(700,1700,2650)
camera.lookAt(-180,0,0)
if (${!!lake}) {
  const {GLTFLoader} = await import('/vendor/GLTFLoader.js')
  const model = await new GLTFLoader().loadAsync('/lake.glb')
  scene.add(model.scene,new THREE.HemisphereLight(0xfff6e4,0x8e9a88,1.75))
  const sun = new THREE.DirectionalLight(0xffeed6,2.5)
  sun.position.set(1900,1500,2100)
  scene.add(sun)
  scene.background = new THREE.Color(0xece3cb)
  scene.fog = new THREE.Fog(0xece3cb,1900,6000)
}
function draw(){renderer.render(scene,camera);return canvas}
draw()
window.events = []
window.captures = 0
const log = (key,...values) => events.push([key, ...values])
canvas.onpointerdown = () => log('canvas')
window.attach = (custom={}) => {
  window.ui = mountSongCinemaUI(box, {
    onFlyTo: (s,f) => {log('fly',s.id,f.source,f.durationMs,f.view);window.flight=f},
    onFlightFrame: (s,p) => log('frame',s.id,p),
    onViewChange: v => log('view',v),
    onTourChange: v => log('play',v),
    onTimeChange: v => log('time',v),
    onWeatherChange: w => log('weather',w?.temperature ?? null),
    onAtmosphereChange: v => log('season',v),
    onLayerChange: (k,v) => log('layer',k,v),
    captureFrame: () => {captures++;return draw()},
    initial:{minutes:600},
    tourIntervalMs:3000, ...custom
  })
}
attach()
</script></html>`
const server = http.createServer((req,res) => {
  const url = req.url
  if (url === '/') return res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}).end(fixture)
  let file
  if (/^\/[a-z]+\.(js|css)$/.test(url)) file = path.join(__dirname, url)
  else if (['/vendor/GLTFLoader.js','/vendor/three.module.js','/vendor/utils/BufferGeometryUtils.js'].includes(url))
    file = path.join(vendor,url.slice(8))
  else if (url === '/lake.glb') file = lake
  if (!file || !fs.existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, {
    'Content-Length':fs.statSync(file).size,
    'Content-Type': file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'model/gltf-binary'
  })
  fs.createReadStream(file).pipe(res)
})

// Count unclipped control boxes, check overlap even between offscreen cards and
// hit-test every fully exposed target. Panels may scroll internally, never the page.
function measure() {
  const root = ui.element.shadowRoot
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

async function run(browser, width, height) {
  const mobile = width === 390, size = width+'x'+height
  const context = await browser.newContext({
    viewport:{width,height}, hasTouch:mobile, isMobile: mobile, reducedMotion:'reduce'
  })
  const p = await context.newPage()
  p.setDefaultTimeout(10000)
  const errors = [], loc = s => p.locator(s)
  const key = k => p.keyboard.press(k)
  const click = s => mobile ? loc(s).tap() : loc(s).click()
  const logs = type => p.evaluate(type => events.filter(e=>e[0]===type),type)
  const focus = async s => assert.equal(await loc(s).evaluate(el => el.getRootNode().activeElement===el),
    true, size+' expected focus '+s+'; got '+await p.evaluate(()=>ui.element.shadowRoot.activeElement?.outerHTML.slice(0,80)))
  const shot = async label => {
    if (proof) await p.screenshot({path:path.join(proof,size+'-'+label+'.png')})
  }
  p.on('console', msg => { if (['error','warning'].includes(msg.type())) errors.push(msg.text()) })
  p.on('pageerror', err => errors.push(err.message))
  let requests = 0
  await p.route('https://api.open-meteo.com/**', route => {
    requests++
    const at = Math.floor(Date.now()/1000)
    const midnight = Math.floor((at+28800)/86400)*86400-28800
    return route.fulfill({json: {
      current: {temperature_2m:21.6, weather_code:2, time:at-(requests===1 ? 0 : 4*3600)},
      daily: { sunrise:[midnight+6*3600+60], sunset:[midnight+18*3600+120] }
    }})
  })
  await p.goto('http://127.0.0.1:'+server.address().port+'/')
  await loc('#weather').waitFor()
  assert.equal(await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getContextAttributes().preserveDrawingBuffer),false)
  let hits = 0, min = Infinity
  const check = async label => {
    const m = await p.evaluate(measure)
    hits += m.hits
    min = Math.min(min,m.min)
    await shot(label)
    assert.deepEqual(m.issues,[],size+' '+label+' '+m.issues.slice(0,6))
    return m
  }
  const {clear} = await check('home')
  assert.ok(clear >= 85, size+' clear '+clear)
  assert.equal(requests,0)
  assert.match(await loc('#freshness').innerText(),/节气预设/)
  await p.mouse.click(width/2,height/2)
  assert.equal((await logs('canvas')).length,1)
  await loc('canvas').focus()
  const order = ['#weather','#save','#open','#tour','#view']
  for (const s of order) { await key('Tab'); await focus(s) }
  for (const s of order.slice(0,-1).reverse()) { await key('Shift+Tab'); await focus(s) }

  await key('Enter')
  await focus('#refresh')
  await check('sky')
  await click('#refresh')
  await loc('#freshness').getByText('实时气象').waitFor()
  assert.match(await loc('#local').innerText(),/多云 21.6°C/)
  assert.equal(await loc('#dawn').innerText(),'日出 06:01')
  assert.equal(await loc('#dusk').innerText(),'日落 18:02')
  await click('#refresh')
  await loc('#freshness').getByText('节气预设').waitFor()
  assert.deepEqual(await logs('weather'),[['weather',21.6],['weather',null]])
  await p.evaluate(()=>{
    const at = Date.now(), midnight = Math.floor((at+28800000)/86400000)*86400000-28800000
    ui.setWeather({source:'cached',weather:{
      temperatureC:9, weatherCode:61, observedAt:at, sunrise:midnight+21600000, sunset:midnight+64800000
    }})
  })
  assert.equal(await loc('#freshness').innerText(),'气象缓存')
  assert.match(await loc('#local').innerText(),/雨 9°C/)
  await p.evaluate(()=>ui.setWeather({source:'offline-fallback',weather:null}))
  await key('Tab')
  await focus('#time')
  await key('End')
  assert.equal(await loc('#readout').innerText(),'23:59')
  await key('Home')
  assert.equal(await loc('#readout').innerText(),'00:00')
  const arc = await loc('#time').boundingBox()
  await p.mouse.move(arc.x+12,arc.y+44)
  await p.mouse.down()
  await p.mouse.move(arc.x+arc.width*.75,arc.y+30,{steps:8})
  await p.mouse.up()
  assert.ok((await logs('time')).at(-1)[1]>1020)
  const switches = ['landmarks','buildings','routes','particles','depth']
  const buttons = ['rain','lotus','sunset','snow'].map(s=>'[data-season='+s+']')
    .concat(switches.map(s=>'[data-layer='+s+']'))
  for (const s of buttons) {
    await key('Tab')
    await focus(s)
    await key('Space')
    assert.ok(await loc(s).evaluate(el=>{
      const b = el.getBoundingClientRect(), c=el.closest('.settings').getBoundingClientRect()
      return b.bottom<=c.bottom+1 && b.top>=c.top-1
    }), 'incomplete focus reveal '+s)
  }
  await check('layers')
  await p.evaluate(()=>{ui.element.shadowRoot.querySelector('.settings').scrollTop=0})
  await focus('[data-layer=depth]')
  assert.deepEqual((await logs('season')).map(e=>e[1]),['rain','lotus','sunset','snow'])
  assert.deepEqual(await logs('layer'),switches.map(k=>['layer',k,false]))
  for (const s of buttons.slice(0,-1).reverse()) { await key('Shift+Tab'); await focus(s) }
  await key('Escape')
  await focus('#weather')

  await click('#open')
  await check('gallery')
  await focus('[data-scene=duan]')
  await click('#next')
  assert.ok(await loc('.strip').evaluate(el=>el.scrollLeft>0))
  await focus('#next')
  await click('#prev')
  assert.equal(await loc('.strip').evaluate(el=>el.scrollLeft),0)
  await focus('#prev')
  await loc('[data-scene=duan]').focus()
  for (const id of ids.slice(1)) {
    await key('Tab')
    await focus('[data-scene='+id+']')
    assert.ok(await loc('[data-scene='+id+']').evaluate(el=>{
      const b=el.getBoundingClientRect(),v=el.parentElement.getBoundingClientRect()
      return b.left>=v.left && b.right<=v.right
    }), 'card offscreen '+id)
  }
  await check('scroll')
  for (const id of ids.slice(0,-1).reverse()) { await key('Shift+Tab'); await focus('[data-scene='+id+']') }
  await key('End')
  await focus('[data-scene=nan]')
  await key('ArrowLeft')
  await focus('[data-scene=shuang]')
  await key('Home')
  await key('Escape')
  await focus('#open')
  for (const id of ids) {
    await click('#open')
    await click('[data-scene='+id+']')
    await focus('#open')
    await loc('#scenery').waitFor({state:'hidden'})
    assert.equal((await logs('fly')).at(-1)[1],id)
  }
  assert.deepEqual((await logs('frame')).map(e=>e[2]), ids.map(()=>1))
  for (const v of ['boat','walk','aerial']) {
    await click('#view')
    await check('view-'+v)
    await click('[data-view='+v+']')
    await focus('#view')
  }
  assert.deepEqual((await logs('view')).map(e=>e[1]),['boat','walk','aerial'])
  await click('#tour')
  await check('tour')
  await p.waitForFunction(()=>events.filter(e=>e[2]==='tour').length===2)
  assert.deepEqual((await logs('fly')).slice(-2).map(e=>e[1]),['duan','su'])
  assert.equal(await loc('#name').innerText(),'苏堤春晓')
  assert.equal(await loc('.dots .here').count(),1)
  await key('Escape')
  assert.equal(await loc('#tour').getAttribute('aria-pressed'),'false')
  assert.ok(await p.evaluate(()=>flight.signal.aborted))

  const [download] = await Promise.all([
    p.waitForEvent('download',{timeout:10000}), click('#save')
  ]).catch(async e=>{
    console.error(size, errors, await p.evaluate(()=>({captures, notice:ui.element.shadowRoot.querySelector('.notice').textContent,
      active:ui.element.shadowRoot.activeElement?.id})))
    throw e
  })
  assert.equal(download.suggestedFilename(),'西湖入画-苏堤春晓.png')
  const png = fs.readFileSync(await download.path())
  if (proof) fs.writeFileSync(path.join(proof,size+'-postcard.png'),png)
  assert.equal(png.readUInt32BE(16),1920)
  assert.equal(png.readUInt32BE(20),1080)
  assert.equal(await p.evaluate(()=>captures),1)
  const pixel = await p.evaluate(async base64=>{
    const img = new Image()
    img.src = 'data:image/png;base64,'+base64
    await img.decode()
    const c=document.createElement('canvas').getContext('2d')
    c.drawImage(img,800,500,1,1,0,0,1,1)
    return Array.from(c.getImageData(0,0,1,1).data)
  },png.toString('base64'))
  if (!lake) assert.deepEqual(pixel,[102,155,152,255])

  if (height===568) {
    await p.evaluate(()=>attach({getWeather:async()=>{throw Error('offline')}}))
    await click('#weather')
    await click('#refresh')
    await loc('#source').getByText('暂未取得天气 · 节气预设').waitFor()
    await key('Escape')
    await focus('#weather')
    await click('#open')
    await p.mouse.click(width/2,height/3)
    assert.ok(await loc('#scenery').isHidden())
    await p.clock.install()
    await p.evaluate(()=>{events.length=0;ui.setTour(true)})
    await p.clock.runFor(30200)
    assert.deepEqual((await logs('fly')).map(e=>e[1]),ids)
    assert.deepEqual(await logs('play'),[['play',true],['play',false]])
    await p.evaluate(()=>{events.length=0})
  }
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.evaluate(()=>ui.selectScene('lei'))
  await p.waitForFunction(()=>events.at(-1)[0]==='frame' && events.at(-1)[2]===1)
  const frames=(await logs('frame')).filter(e=>e[1]==='lei').slice(height===568 ? 0 : 1).map(e=>e[2])
  assert.ok(frames.some(n=>n>0&&n<1) && frames.every((n,i)=>!i || n>=frames[i-1]))
  await p.evaluate(()=>{ui.setTour(true);attach({getWeather:false});ui.destroy();ui.destroy()})
  assert.equal(await loc('[data-song-cinema]').count(),0)
  assert.equal(await loc('main').evaluate(el=>el.style.position),'')
  assert.equal(await loc('canvas').count(),1)
  await context.close()
  assert.deepEqual(errors,[],size+' console '+errors)
  console.log(JSON.stringify({size, clear:+clear.toFixed(2), min, hits, scenes:ids.length, frames:frames.length, errors}))
}

async function main() {
  if (proof) fs.mkdirSync(proof,{recursive:true})
  await new Promise((resolve,reject)=>server.once('error',reject).listen(Number(process.env.SONG_PORT||0),'127.0.0.1',resolve))
  let browser
  try {
    browser = await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
    for (const [w,h] of sizes) if (!process.env.SONG_HEIGHT || h===Number(process.env.SONG_HEIGHT)) await run(browser,w,h)
  } finally {
    try { await browser?.close() } finally { server.close(); server.closeAllConnections() }
  }
}
main().catch(err=>{console.error(err); process.exitCode=1})
