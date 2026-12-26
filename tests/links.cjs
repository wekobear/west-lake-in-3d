// Real navigation, without an already-loaded overview or another hash in memory.
const {chromium}=require('playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const url='http://127.0.0.1:5207/',dir='scratch/r63-compare/tour'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']})
 const runs=[]
 try{
  for(const [width,height,scale] of [[390,844,2],[1440,900,1]]){
   const mobile=width===390
   for (const path of ['catalog','duan/B5','duan/390','ping/G4']){
    const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,isMobile:mobile,hasTouch:mobile})
    const errors=[]
    p.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(url))errors.push(r.url())})
    p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    p.on('pageerror',e=>errors.push(e.stack))
    await p.goto(url+'#'+path)
    if(path==='catalog'){
     await p.waitForFunction(()=>document.querySelector('#library[open] .thumb-card img')?.naturalWidth>0)
     await p.keyboard.press('Escape')
     await p.waitForFunction(()=>!document.querySelector('dialog[open]')&&!location.hash)
    }else{
     await p.waitForFunction(([s,k])=>window.__guide?.spot===s&&__guide.assets.key===k&&__guide.assets.ready&&!__guide.view.tween,path.split('/'),{timeout:60000})
     assert.equal(await p.evaluate(()=>__guide.assets.lastError??null),null)
    }
    await p.waitForLoadState('networkidle')
    const scroll=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
    runs.push({width,height,scale,path,errors,scroll})
    assert.deepEqual(errors,[]);assert.equal(scroll,0)
    console.log(width,path,'PASS')
    await p.close()
   }
  }
 }finally{
  fs.writeFileSync(dir+'/links.json',JSON.stringify(runs,null,2))
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
