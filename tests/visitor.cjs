// Run against the local guide server with node tests/visitor.cjs.
const { chromium } = require('../scratch/roam/browser/node_modules/playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const url = 'http://127.0.0.1:5216/roam.html';
const out = path.join(__dirname,'../scratch/roam/paths','visitor');
const start = Date.now();
const report = { url, started:new Date(start), checks:{}, warnings:[], errors:[] };
const distance = (a,b) => Math.hypot(a.x-b.x,a.n-b.n,a.z-b.z);
const compact = s => ({x:s.x,n:s.n,z:s.z,mode:s.mode,yaw:s.yaw,pitch:s.pitch,
  metres:s.metres,seconds:s.seconds,frame:s.frame});
const snap = p => p.evaluate(()=>window.__roam.snapshot());
function save(key,value) {
  report.checks[key]=value;
  console.log(key, JSON.stringify(value).slice(0,300));
}
async function photograph(p,name) {
  await p.screenshot({path:path.join(out,name+'.jpg'),quality:88});
}
async function rendered(p,count=4) {
  const target=(await snap(p)).frame+count;
  await p.waitForFunction(f=>window.__roam.snapshot().frame>=f,target);
  return snap(p);
}
async function scene(browser,mobile=false) {
  const context=await browser.newContext(mobile ?
    {viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1.5} :
    {viewport:{width:1280,height:800}});
  const p=await context.newPage();
  p.setDefaultTimeout(30000);
  p.on('pageerror',e=>report.errors.push(e.stack || e.message));
  p.on('console',e=>{
    if(e.type()==='error') report.errors.push(e.text().slice(0,600));
    if(e.type()==='warning') report.warnings.push(e.text().slice(0,400));
  });
  p.on('response',r=>{if(r.status()>=400)report.errors.push(r.status()+' '+r.url())});
  p.on('requestfailed',r=>report.errors.push(r.failure()?.errorText+' '+r.url()));
  p.on('crash',()=>report.errors.push('Page crashed'));
  // Observe trusted events in Chrome's own time domain, including rendering
  // delays between key press/release and their corresponding movement frames.
  await p.addInitScript(()=>{
    window.testEvents=[];
    for(const type of ['keydown','keyup','blur','pointerdown','pointerup','pointercancel','webglcontextlost']){
      window.addEventListener(type,e=>{
        if(!e.isTrusted || type==='blur' && e.target!==window) return;
        testEvents.push({type,at:performance.now(),code:e.code,id:e.pointerId,target:e.target.id});
      },true);
    }
  });
  await p.goto(url);
  await p.waitForFunction(()=>window.__roam?.snapshot().frame>=4 && document.querySelector('#loader').hidden,
    undefined,{timeout:60000});
  const s=await snap(p);
  assert.equal(s.geo.inputs,18);
  assert(s.geo.ridge>0 && s.geo.city>0 && s.geo.trees>0 && s.geo.facades>0);
  save(mobile?'mobileScene':'desktopScene',{geo:s.geo,version:s.models.version});
  return p;
}
async function station(p,id,key='station-'+id) {
  await p.waitForFunction(id=>{
    const s=window.__roam.snapshot();
    return s.id===id && s.models.loaded.includes(id) && s.models.visible.includes(id);
  },id);
  const s=await rendered(p,2);
  assert.deepEqual(s.models.failed,[]);
  assert(s.draw.triangles>0 && s.draw.calls>0);
  save(key,{...compact(s),title:await p.locator('#title').innerText(),
    visible:s.models.visible,triangles:s.draw.triangles});
}
async function measure(p,keys,ms,label) {
  const from=await snap(p);
  const cursor=await p.evaluate(()=>testEvents.length);
  for (const key of keys) await p.keyboard.down(key);
  await p.waitForTimeout(ms);
  for (const key of [...keys].reverse()) await p.keyboard.up(key);
  const to=await rendered(p,2);
  const events=await p.evaluate(i=>testEvents.slice(i).filter(e=>e.type.startsWith('key')),cursor);
  assert.equal(events.length,keys.length*2);
  const real=(events.at(-1).at-events[0].at)/1000;
  const dt=to.seconds-from.seconds, travelled=to.metres-from.metres;
  const actual=distance(to,from);
  save(label,{keys,real,dt,travelled,actual,wallMps:actual/real,simulationMps:travelled/dt,
    frames:to.frame-from.frame,from:compact(from),to:compact(to)});
  assert(Math.abs(dt-real)<.16*real+.04,'movement clock differs from real key duration');
  assert(Math.abs(actual/real-1.4)<.25,'real walking speed');
  assert(Math.abs(travelled/dt-1.4)<.002,'movement integration');
  assert(Math.abs(actual-travelled)<.003,'distance display differs from displacement');
  if(keys.length===2) {
    const right=(to.x-from.x)*Math.cos(from.yaw)-(to.n-from.n)*Math.sin(from.yaw);
    assert(right/actual>.53 && right/actual<.84,'diagonal input');
  } else assert(to.x<from.x && to.n<from.n,'forward from Duan bridge');
}
async function checkStops(p) {
  // Chrome normally gives each Playwright tab synthetic focus. Disable it
  // for this check and switch to a real blank tab to produce a trusted blur.
  const cdp=await p.context().newCDPSession(p);
  const other=await p.context().newPage();
  await p.bringToFront();
  await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:false});
  const before=await p.evaluate(()=>testEvents.filter(e=>e.type==='blur').length);
  const start=await snap(p);
  await p.keyboard.down('w');
  const walking=await rendered(p);
  assert(distance(start,walking)>.02);
  await other.bringToFront();
  await p.waitForFunction(n=>testEvents.filter(e=>e.type==='blur').length>n,before,{polling:50});
  await p.bringToFront();
  const stopped=await snap(p), still=await rendered(p,6);
  await p.keyboard.up('w');
  await other.close();
  await cdp.detach();
  assert.equal(distance(stopped,still),0,'continued moving after blur');
  await p.keyboard.down('w');
  assert(distance(still,await rendered(p))>.02);
  await p.locator('#instructions').click();
  await p.locator('#tips[open]').waitFor();
  const modal=await snap(p);
  await p.keyboard.down('d');
  await rendered(p,5);
  await p.keyboard.up('d');
  await p.keyboard.press('Escape');
  await p.locator('#tips').waitFor({state:'hidden'});
  const closed=await rendered(p);
  await p.keyboard.up('w');
  assert.equal(distance(modal,closed),0,'continued moving through dialog');
  assert.equal(modal.seconds,closed.seconds);
  save('stop',{trustedBlur:true,afterBlur:distance(stopped,still),afterDialog:distance(modal,closed)});
}
async function checkFlight(p) {
  const {createPaths}=await import('../guide/paths.js');
  const paths=createPaths(JSON.parse(fs.readFileSync(path.join(__dirname,'../guide/data.json'))));
  const start=await snap(p);
  const switchMode=async mode=>{
    await p.keyboard.press('f');
    await p.waitForFunction(mode=>{
      const s=window.__roam.snapshot();return s.mode===mode && !s.changing;
    },mode);
    const button=mode==='fly'?'#aloft':'#onfoot';
    assert.equal(await p.getAttribute(button,'aria-pressed'),'true');
    return snap(p);
  };
  const hold=async (key,ms)=>{
    await p.keyboard.down(key);await p.waitForTimeout(ms);await p.keyboard.up(key);return snap(p);
  };
  const flying=await switchMode('fly');
  assert(flying.z>start.z+40);
  const high=await hold('e',690),low=await hold('q',430),overLake=await hold('d',1100);
  assert(high.z-flying.z>5 && high.z-low.z>3,'climb and descend');
  const expected=paths.nearest(overLake.x,overLake.n);
  const offset=Math.hypot(overLake.x-expected.x,overLake.n-expected.n);
  assert(distance(low,overLake)>18 && offset>12,'fly clear of bridge');
  await photograph(p,'flight');
  const landed=await switchMode('walk');
  save('flight',{z:[start.z,flying.z,high.z,low.z,landed.z],moved:distance(low,overLake),
    offset,landingError:distance(expected,landed),expected,landed:compact(landed)});
  assert(distance(expected,landed)<.002,'land on closest footpath');
  assert.equal(landed.metres,start.metres);
  assert.equal(landed.seconds,start.seconds);
}
async function checkLight(p) {
  // Read a patch of the actual screenshot, independent of the HUD and
  // application state. The hour selector alone does not prove relighting.
  async function colour(){
    const image=await p.screenshot({clip:{x:520,y:125,width:240,height:118}});
    return p.evaluate(async png=>{
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(png),c=>c.charCodeAt(0))]));
      const ctx=new OffscreenCanvas(1,1).getContext('2d');
      ctx.drawImage(bitmap,0,0,1,1);bitmap.close();
      return [...ctx.getImageData(0,0,1,1).data].slice(0,3);
    },image.toString('base64'));
  }
  const sky={noon:await colour()};
  for (const hour of ['dusk','dawn','late','noon']) {
    await p.locator('#hour').click();
    const item=p.locator('[data-hour="'+hour+'"]');
    await item.click();
    assert.equal((await snap(p)).hour,hour);
    assert.equal(await item.getAttribute('aria-pressed'),'true');
    await p.waitForTimeout(1360);
    sky[hour]=await colour();
    if(hour==='dusk') await photograph(p,'dusk');
  }
  save('skyRgb',sky);
  assert(Math.hypot(...sky.dusk.map((v,i)=>v-sky.noon[i]))>12,'unchanged sky colour');
}
async function desktop(browser) {
  const p=await scene(browser);
  await station(p,'duan');
  await measure(p,['w'],2500,'forward');
  await measure(p,['w','d'],1450,'diagonal');
  await checkStops(p);
  const metres=(await snap(p)).metres;
  for(const [i,id] of ['ping','su','san','lei'].entries()) {
    await p.keyboard.press(String(i+2));
    await station(p,id);
    assert.equal((await snap(p)).metres,metres);
  }
  await p.locator('#mini').click();
  await p.locator('#chooser').getByRole('button',{name:'前往断桥残雪'}).click();
  await station(p,'duan','mapReturn');
  assert.equal((await snap(p)).metres,metres);
  await checkFlight(p);
  await p.keyboard.press('r');
  await checkLight(p);
  const before=(await snap(p)).metres;
  await p.locator('#mini').click();
  await p.locator('#willow').click();
  await p.waitForFunction(()=>__roam.snapshot().models.visible.includes('bai'));
  const angle=await snap(p);
  assert.equal(await p.locator('#title').innerText(),'白堤柳影');
  assert.equal(angle.metres,before);
  await measure(p,['w'],1200,'willowWalk');
  await photograph(p,'willow');
  await p.keyboard.press('f');
  await p.waitForFunction(()=>__roam.snapshot().mode==='fly'&&!__roam.snapshot().changing);
  for(const [i,id] of ['duan','ping','su','san','lei'].entries()){
    await p.keyboard.press(String(i+1));
    await station(p,id,'fly-'+id);
    assert.equal((await snap(p)).mode,'fly');
    if(id==='lei')await photograph(p,'tower');
  }
  await finish(p,'desktop');
}
async function touch(browser) {
  const p=await scene(browser,true);
  await station(p,'duan','mobileStart');
  const cdp=await p.context().newCDPSession(p);
  const b=await p.locator('#joystick').boundingBox();
  const center={id:11,x:b.x+b.width/2,y:b.y+b.height/2};
  const forward={...center,y:center.y-36},finger={id:12,x:216,y:395};
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const initial=await snap(p);
  await send('touchStart',center);
  await send('touchMove',forward);
  await rendered(p,3);
  await send('touchStart',forward,finger);
  const from=await snap(p);
  for(let i=1;i<=8;i++){
    await send('touchMove',forward,{...finger,x:finger.x+i*12,y:finger.y-i*8});
    await p.waitForTimeout(48);
  }
  const moving=await rendered(p,2);
  await photograph(p,'joystick');
  await send('touchEnd');
  const stopped=await rendered(p,2),still=await rendered(p,6);
  const down=await p.evaluate(()=>testEvents.filter(e=>e.type==='pointerdown'));
  save('touch',{down,walked:moving.metres-initial.metres,duringLook:distance(from,moving),
    yaw:moving.yaw-from.yaw,pitch:moving.pitch-from.pitch,afterRelease:distance(still,stopped)});
  assert(new Set(down.map(e=>e.id)).size>=2);
  assert(moving.yaw-from.yaw>.3 && moving.pitch-from.pitch>.2,'look around');
  assert(distance(from,moving)>.2,'simultaneous walking and looking');
  assert.equal(distance(still,stopped),0,'stick release');
  await cdp.detach();
  await finish(p,'mobile');
}
async function finish(p,key){
  const events=await p.evaluate(()=>testEvents);
  assert(!events.some(e=>e.type==='webglcontextlost'));
  fs.writeFileSync(path.join(out,key+'-events.json'),JSON.stringify(events,null,2));
  assert.deepEqual((await snap(p)).models.failed,[]);
  await p.context().close();
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',args:['--enable-gpu','--use-angle=metal']});
  try {
    report.browser=browser.version();
    await desktop(browser);
    await touch(browser);
    assert.deepEqual(report.errors,[]);
    report.passed=true;
  } catch(error) {
    report.passed=false;
    report.failure=error.stack;
    for(const c of browser.contexts()) for(const p of c.pages())
      if(p.url().startsWith(url))await photograph(p,'failure').catch(()=>{});
    throw error;
  } finally {
    await browser.close();
    report.duration=(Date.now()-start)/1000;
    fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
    console.log('elapsed',report.duration,'s',out);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
