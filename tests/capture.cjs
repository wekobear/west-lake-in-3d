const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const {url,folder:root}=require('./preview.cjs')
const cases=['','duan/B5','duan/390','ping/G4','su/1100','san/760','lei/1330','duan/258','duan/455','san/948','catalog']
const [tag='R63',...args]=process.argv.slice(2)
const folder=root+'/'+tag
fs.mkdirSync(folder,{recursive:true})
async function capture(browser,width,height){
 const mobile=width<600
 const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'})
 const errors=[],shots=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('request',r=>{if(!r.url().startsWith(url)&&/^https?:/.test(r.url()))errors.push(r.url())})
 page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
 page.on('pageerror',e=>errors.push(e.stack))
 await page.goto(url)
 await page.waitForFunction(()=>window.__guide?.view?.basin?.ready)
 console.log(await page.evaluate(()=>{const gl=__guide.view.renderer.getContext();return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}))
 for(const path of args.length?args:cases){
  const t=Date.now()
  if(path)await page.evaluate(path=>location.hash=path,path)
  if(path==='catalog')await page.waitForSelector('#library[open] #lib-gallery button')
  else if(path)await page.waitForFunction(([s,k])=>__guide.spot===s&&__guide.assets.key===k&&(__guide.assets.lastError||__guide.assets.ready&&!__guide.view.tween),path.split('/'),{timeout:90000})
  assert.equal(await page.evaluate(()=>__guide.assets.lastError??null),null)
  const ready=Date.now()-t
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(600)
  const state=await page.evaluate(()=>{
   const {view:v,assets:a}=__guide,c=v.camera
   return {camera:[...c.position.toArray(),...c.quaternion.toArray(),c.fov,c.aspect,c.zoom],size:[v.canvas.clientWidth,v.canvas.clientHeight],placed:a.active?.placed,elapsed:Math.round(performance.now()),overflow:document.documentElement.scrollWidth-window.innerWidth}
  })
  const name=width+'-'+(path.replace('/','-')||'lake')
  shots.push({name,ready,...state})
  await page.screenshot({path:folder+'/'+name+'.png'})
  console.log(name,ready,state.size,state.placed,errors.length)
  fs.writeFileSync(folder+'/'+width+'.json',JSON.stringify({shots,errors},null,2))
  if(errors.length)console.log(errors[0].toString().slice(-1800))
 }
 await page.close();assert.deepEqual(errors,[])
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal','--no-first-run']})
 try{for(const [w,h]of [[1440,900],[390,844]])await capture(browser,w,h)}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
