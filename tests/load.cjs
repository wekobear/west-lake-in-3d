const {chromium}=require('playwright')
const fs=require('node:fs')
const tag=process.argv[2]||'R63'
const dir='scratch/r63-compare/'+tag
fs.mkdirSync(dir,{recursive:true})
const url='http://127.0.0.1:5207/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const rows=[]
 try{
  for(const [width,height] of [[1440,900],[390,844]])for(let run=0;run<3;run++){
   const mobile=width<600,page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'})
   for(const warm of [false,true]){
    await page.goto(url)
    await page.waitForFunction(()=>__guide.view?.basin?.ready&&document.querySelector('#boot.done')&&getComputedStyle(document.querySelector('#boot')).visibility==='hidden')
    const row={width,run,warm}
    for(const key of ['lake','B5','390']){
     const t=key==='lake'?0:await page.evaluate(k=>{performance.clearResourceTimings();location.hash='duan/'+k;return performance.now()},key)
     if(t)await page.waitForFunction(k=>__guide.assets.key===k&&__guide.assets.ready&&!__guide.view.tween,key,{timeout:90000})
     row[key]=await page.evaluate(async start=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const v=__guide.view,gl=v.renderer.getContext()
      // Ensure the draw has finished on the GPU, including first-use shader compilation.
      gl.finish()
      const list=performance.getEntriesByType('resource')
      return {ms:Math.round(performance.now()-start),requests:list.length,transfer:list.reduce((s,r)=>s+r.transferSize,0),branches:list.filter(r=>r.name.includes('/04-')).map(r=>[r.name.split('/').pop(),r.transferSize])}
     },t)
     await page.waitForLoadState('networkidle')
    }
    rows.push(row);console.log(width,run,warm,row.lake.ms,row.B5.ms,row['390'].ms)
    fs.writeFileSync(dir+'/load.json',JSON.stringify(rows,null,2))
   }
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
