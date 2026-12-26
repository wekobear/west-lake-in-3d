const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {url}=require('./preview.cjs')

async function check(browser,width,height,reducedMotion){
 const p=await browser.newPage({viewport:{width,height},reducedMotion})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 try{
  await p.goto(url+'?classic=1')
  await p.waitForFunction(()=>window.__guide?.view?.basin?.ready)
  let ids
  for(let i=0;!ids||i<ids.length;i++){
   await p.click('#orbit')
   await p.waitForFunction(()=>!__guide.view.tween)
   await p.waitForTimeout(200)
   const tags=await p.evaluate(()=>Array.from(document.querySelectorAll('#stage .spot-tag'))
    .filter(el=>getComputedStyle(el).visibility==='visible'&&el.style.opacity==='1')
    .map(el=>{
     const {top,left,right,bottom}=el.getBoundingClientRect()
     const x=Math.round(parseFloat(el.style.left)),y=Math.round(parseFloat(el.style.top))
     return {id:el.dataset.poi,x,y,top,left,right,bottom:bottom+24,
      hit:document.elementFromPoint(x,y)?.closest('.spot-tag')?.dataset.poi}
    }))
   for(const a of tags){
    assert.equal(a.hit,a.id,JSON.stringify(a))
    for(const b of tags)if(a!==b)
     assert.ok(a.top>=b.bottom||a.bottom<=b.top||a.left>=b.right||a.right<=b.left,JSON.stringify([a,b]))
   }
   ids??=tags.map(t=>t.id)
   assert.ok(ids.includes('duan'))
   assert.deepEqual(tags.map(t=>t.id),ids)
   const {id,x,y}=tags[i]
   if(width===1440&&id==='duan')assert.deepEqual([x,y],[505,380])
   await p.mouse.click(x,y)
   // Check the actual click handler before the protocol-side URL cache.
   assert.deepEqual(await p.evaluate(()=>[location.hash,__guide.spot]),['#'+id,id])
   assert.equal(new URL(p.url()).hash,'#'+id)
  }
  console.log(width,height,reducedMotion,ids.join(','))
  assert.deepEqual(errors,[])
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 try{
  for(const [w,h] of [[1440,900],[1920,1080]])
   for(const motion of ['reduce','no-preference'])await check(b,w,h,motion)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
