// Real key and pointer activation, including the final partial page in both views.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {url}=require('./preview.cjs')

async function visit(browser,width,height){
 const mobile=width===390, errors=[]
 const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1})
 const click=s=>mobile?p.locator(s).tap():p.locator(s).click()
 const key=k=>p.keyboard.press(k)
 const close='#library form button'
 const focus=async s=>assert.ok(await p.locator(s).evaluate(el=>document.hasFocus()&&
   el===el.getRootNode().activeElement), 'expected focus on '+s)
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(['warning','error'].includes(m.type()))errors.push(m.text())})
 p.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
 try{
  await p.goto(url)
  await p.waitForFunction(()=>window.__guide?.view?.song?.models.groups.has('lei')&&
    getComputedStyle(document.querySelector('#boot')).visibility==='hidden')
  const gpu=await p.evaluate(async()=>{
   const v=__guide.view,gl=v.renderer.getContext()
   await Promise.all(v.song.ui.element.shadowRoot.getAnimations().map(a=>a.finished))
   return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  assert.match(gpu,/Metal.*M2 Pro/)
  await click('[data-song-cinema] #open')
  await click('[data-song-cinema] #read')
  const volume='#anthology select:first-child',item='#anthology select:last-child'
  await p.focus('#take')
  for(const i of [1,2,3,4,0]){
   for(const [selector,value] of [[volume,i],[item,1]]){
    await p.locator(selector).selectOption(String(value))
    await focus(selector)
   }
  }
  await click('#inspect')
  await p.locator('#library[open] .lib-more').waitFor()
  await focus(close)
  await p.evaluate(()=>{
   window.lostFocus=0
   const dialog=document.querySelector('#library')
   const check=()=>{
    if(!dialog.open)return
    if(!dialog.contains(document.activeElement))window.lostFocus++
    requestAnimationFrame(check)
   }
   check()
  })
  for(const [mode,id,size,total] of [['thumbs','lib-gallery',24,531],['objects','lib-results',70,12747]]){
   await click('#lib-'+mode)
   await focus('#lib-'+mode)
   await p.locator('#'+id+' button').first().focus()
   await p.locator('#lib-'+mode).evaluate(button=>button.click())
   await focus('#lib-'+mode)
   for(const region of ['3','']){
    await p.locator('#'+id+' button').first().focus()
    await p.selectOption('#collection',region)
    await focus('#collection')
   }
   for(const text of ['无此对象012345','白堤','']){
    await p.fill('#search',text)
    await focus('#search')
   }
   await key('Shift+Tab');await key('Shift+Tab');await focus(close)
   let pages=0
   for(let start=size;start<total;start+=size){
    const end=Math.min(total,start+size)
    // Reproduce the reviewer's exact entry on the first and last page.
    if(start===size||end===total){
     if(end===total)await p.locator(close).focus()
     await key('Shift+Tab');await focus('#library .lib-more')
     await key('Enter')
    }else await click('#library .lib-more')
    const state=await p.evaluate(({id,start})=>{
     const list=document.getElementById(id),first=list.children[start],r=first.getBoundingClientRect()
     return {
      count:list.children.length,more:list.lastElementChild.classList.contains('lib-more'),
      focused:document.hasFocus()&&document.activeElement===first&&first.closest('dialog').matches(':modal'),
      hit:first.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
     }
    },{id,start})
    assert.deepEqual(state,{count:end+Number(end<total),more:end<total,focused:true,hit:true},mode+' '+start)
    if(start===size||end===total){
     await key('Tab');await focus('#'+id+' button:nth-child('+(start+2)+')')
    }
    pages++
   }
   await p.locator(close).focus()
   await key('Shift+Tab');await focus('#'+id+' button:last-child')
   await key('Tab');await focus(close)
   console.log(width+'x'+height,mode,pages,'expansions,',total,'entries')
  }
  assert.equal(await p.evaluate(()=>window.lostFocus),0)
  await key('Escape');await focus('[data-song-cinema] #open')
  assert.deepEqual(errors,[])
  console.log('PASS',width+'x'+height,gpu)
 } finally {await p.close()}
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--use-gl=angle','--use-angle=metal','--enable-gpu']})
 try{
  for(const [w,h] of [[390,568],[390,844],[1440,900],[1920,1080]]){
   if(process.argv.length===2||process.argv.includes(String(h)))await visit(browser,w,h)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
