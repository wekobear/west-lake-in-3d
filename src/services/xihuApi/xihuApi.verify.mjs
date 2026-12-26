// Node 24+, no installation. --require-live turns external unavailability into a failed check.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import {
  R47, XIHU_CENTER, OPEN_METEO_URL, WEATHER_TIMEOUT_MS, ROUTES, wgs84ToScene, sceneToWgs84,
  adaptLocalLayers, tileAt, getLightWindows, sliceLocalTile, sampleDsm, solarPosition, lunarPosition,
  createLayerRegistry, getScenicTelemetry, sampleRoute, getRoute, xihuTime, createWeatherClient,
} from './index.ts'

const guide = JSON.parse(readFileSync(new URL('../../../guide/data.json', import.meta.url)))
const near = (value, expected, tolerance) => assert.ok(Math.abs(value-expected) <= tolerance,
  [value, 'expected', expected, 'within', tolerance].join(' '))
const dist = (a,b) => Math.hypot(...a.map((v,i)=>v-b[i]))
const minute = 60_000
const at = xihuTime('2026-09-25',720)

test('R47 independent control points, axes and two-way precision', t => {
  assert.deepEqual(wgs84ToScene({lon:120.14,lat:30.245}),[0,0,0])
  near(dist(wgs84ToScene(XIHU_CENTER),[856.625,0,210.6283]),0,1e-8)
  near(dist(wgs84ToScene({lon:120.15,lat:30.255,elevationM:17.5}),[962.5,10,-1108.57]),0,1e-8)
  let worst = 0
  for (let i=0; i<=100; i++) for (let j=0; j<=100; j++) {
    const src = {lon:120.03+.0027*i, lat:30.16+.0019*j, elevationM: i-j+7.53}
    const dest = sceneToWgs84(wgs84ToScene(src))
    worst = Math.max(worst,Math.hypot((src.lon-dest.lon)*96250,(src.lat-dest.lat)*110857,src.elevationM-dest.elevationM))
  }
  t.diagnostic('10,201 WGS84 round trips, maximum numerical error ' + worst + ' m')
  assert.ok(worst < 1e-8)
  for (const p of Object.values(guide.spots)) {
    const scene = [p[0],p[2],-p[1]]
    near(dist(scene,wgs84ToScene(sceneToWgs84(scene))),0,1e-8)
  }
  assert.throws(()=>wgs84ToScene({lon:30,lat:120}), RangeError)
  assert.throws(()=>sceneToWgs84([Infinity,0,0]),RangeError)
})

test('Local layers preserve islands, slice actual roads and reject a different CRS', () => {
  const g = adaptLocalLayers(guide)
  assert.deepEqual(g.water.map(p=>p.length),guide.water.map(p=>p.length))
  assert.deepEqual(g.pois.find(p=>p.id==='lei').point,[482.67,33,1232.05])
  assert.deepEqual(g.greenways[1].path[0],[19.818,0,-943.626])
  const aligned = {crs:R47,osm_relation_2308774_xy:{type:'MultiPolygon',coordinates:guide.water},
    r47_spots:guide.spots,axis_xy:{4326974:guide.bai}}
  const layers = adaptLocalLayers(aligned)
  assert.deepEqual(layers.water,g.water)
  assert.deepEqual(layers.greenways[0].path,g.greenways[1].path)
  assert.throws(()=>adaptLocalLayers({...aligned,crs:{...R47,glb:'X,Y,Z'}}),RangeError)
  const duan = g.pois.find(p=>p.id==='duan')
  const tile = tileAt(sceneToWgs84(duan.point),18)
  const slice = sliceLocalTile(g,tile)
  assert.deepEqual(slice.pois,[duan])
  assert.equal(slice.greenways[0].id,'bai')
  assert.ok(slice.greenways[0].path.length < guide.bai.length)
  assert.deepEqual(sliceLocalTile(g,{x:0,y:0,z:5}),{greenways:[],pois:[]})
})

test('XYZ, optional provider availability, no credentials in registry serialization', () => {
  const tile = tileAt(XIHU_CENTER,14)
  assert.deepEqual(tile,{z:14,x:13660,y:6746})
  const registry = createLayerRegistry()
  assert.equal(registry.osm.url(tile),'https://tile.openstreetmap.org/14/13660/6746.png')
  assert.match(registry.vector.url(tile),/shortbread_v1\/14\/13660\/6746\.mvt$/)
  assert.match(registry.terrain.url(tile),/terrarium\/14\/13660\/6746\.png$/)
  for (const key of ['amap','tianditu','mapbox','cesiumIon']) assert.equal(registry[key].status,'skipped')
  assert.throws(()=>registry.vector.url({...tile,z:15}),RangeError)
  assert.throws(()=>registry.osm.url({...tile,x:-1}),RangeError)
  const dummy = 'test-only characters &+'
  const opt = createLayerRegistry({AMAP_JS_KEY:dummy, TIANDITU_KEY:dummy, MAPBOX_PUBLIC_TOKEN:'pk.'+dummy,
    CESIUM_ION_ASSET_ID:'3', CESIUM_ION_TOKEN:dummy})
  assert.ok(!JSON.stringify(opt).includes(dummy))
  assert.equal(opt.amap.crs,'GCJ-02')
  assert.equal(opt.amap.sdkOptions().key,dummy)
  assert.equal(opt.cesiumIon.resourceOptions().assetId,3)
  assert.equal(new URL(opt.tianditu.url(tile)).searchParams.get('TILEROW'),'6746')
  assert.equal(new URL(opt.mapbox.url(tile)).searchParams.get('access_token'),'pk.'+dummy)
  assert.equal(createLayerRegistry({MAPBOX_PUBLIC_TOKEN:'sk.'+dummy}).mapbox.status,'skipped')
})

test('DEM pixel centres, interpolation, north-up, no-data and Terrarium source height', () => {
  const grid = {affine:[10,0,-10,0,-10,10],width:2,height:2,dsm_z:new Float32Array([0,10,20,30])}
  assert.equal(sampleDsm(grid,[-5,0,-5]),0)
  assert.equal(sampleDsm(grid,[5,8,5]),30)
  assert.equal(sampleDsm(grid,[0,0,0]),15)
  assert.equal(sampleDsm(grid,[0,0,6]),null)
  grid.dsm_z[3]=NaN
  assert.equal(sampleDsm(grid,[0,0,0]),null)
  assert.equal(sampleDsm(grid,[-5,0,-5]),0)
  assert.equal(createLayerRegistry().terrain.decode(128,7,128),7.5)
})

function inRing([x,,z], ring) {
  let hit = false
  for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
    const [a,b]=ring[i], [c,d]=ring[j]
    if ((b > -z) !== (d > -z) && x < a + (c-a)*(-z-b)/(d-b)) hit=!hit
  }
  return hit
}

test('10,001 samples per path, smooth arc-length progress, real piers, R47 land excluded', t => {
  const piers = [[1594,.45,-851.75],[-105.44,.45,439.95],[-191.69,.45,1151.98],[-769.22,.45,-966.76]]
  for (const id of Object.keys(ROUTES)) {
    const route = getRoute(id)
    assert.equal(route,getRoute(id))
    let previous = sampleRoute(id,0), lastDelta, maxTurn = 0, visited = 0
    assert.deepEqual(sampleRoute(id,-1),previous)
    assert.deepEqual(sampleRoute(id,2),route.sample(1))
    const step = route.lengthM/10000
    for (let i=0; i<=10000; i++) {
      const p = route.sample(i/10000)
      assert.ok(p.every(Number.isFinite))
      if (i>0) {
        const delta=p.map((n,k)=>n-previous[k])
        near(Math.hypot(...delta),step,.06*step)
        if (lastDelta) {
          const cosine=delta.reduce((s,n,k)=>s+n*lastDelta[k],0)/Math.hypot(...delta)/Math.hypot(...lastDelta)
          maxTurn = Math.max(maxTurn,Math.acos(Math.min(1,cosine))*180/Math.PI)
        }
        lastDelta=delta
      }
      if (id==='boat') {
        assert.equal(p[1],.45)
        assert.ok(guide.water.some(([outer,...holes])=>inRing(p,outer)&&!holes.some(r=>inRing(p,r))), 'land at '+p)
        if (visited < piers.length && dist(p,piers[visited]) < 1) visited++
      } else assert.ok(p[1]>=1)
      previous=p
    }
    if (id==='boat') assert.equal(visited,4)
    assert.ok(maxTurn < 25)
    t.diagnostic(id+' '+route.lengthM.toFixed(2)+' m, largest sample turn '+maxTurn.toFixed(2)+'°')
  }
})

// Independent PyEphem reference, 30.2431 N / 120.1489 E, pressure=0, upper limb at -34 arcmin.
test('Solar geometry and CST sunrise/sunset vs independent ephemeris', () => {
  const cases = [
    ['2026-03-20',59.5336,176.57697,363.8,1090.53],
    ['2026-06-21',83.18964,177.77742,298.2,1144.1],
    ['2026-09-25',58.84311,184.25786,349.167,1072.767],
    ['2026-12-21',36.3155,180.76733,411.4,1023.2],
  ]
  for (const [date,alt,az,rise,set] of cases) {
    const time = xihuTime(date,720)
    const sun = solarPosition(time), day=getLightWindows(time)
    near(sun.altitudeDeg,alt,.05)
    near(sun.azimuthDeg,az,.1)
    near(day.sunrise,xihuTime(date,rise),minute)
    near(day.sunset,xihuTime(date,set),minute)
    assert.ok(day.morningGolden.start<day.sunrise && day.morningGolden.end>day.sunrise)
    assert.ok(day.eveningGolden.start<day.sunset && day.eveningGolden.end>day.sunset)
    assert.ok(day.sudiMistWindow.start<day.sunrise && day.sudiMistWindow.end>day.sunrise)
    assert.ok(solarPosition(day.sunrise).direction[0] > 0 && solarPosition(day.sunset).direction[0]<0)
  }
  assert.equal(xihuTime('2024-02-29',1440),Date.parse('2024-03-01T00:00:00+08:00'))
  assert.throws(()=>xihuTime('2026-02-29'), RangeError)
  assert.throws(()=>xihuTime('2026-09-25',-1), RangeError)
})

test('Moonrise at Pinghu, no-rise day, west facade incidence and stale telemetry', () => {
  const day=getLightWindows(at)
  near(day.pinghuMoonrise.at,xihuTime('2026-09-25',1018.95),2*minute)
  near(day.pinghuMoonrise.azimuthDeg,94.93047,.3)
  assert.equal(getLightWindows(xihuTime('2026-09-06')).pinghuMoonrise,null)
  near(lunarPosition(at).altitudeDeg,-59.3079,.3)
  const sunset=getScenicTelemetry(day.sunset-5*minute)
  assert.ok(sunset.leifengIncidenceDeg < 5)
  assert.equal(sunset.suggestedView,'长桥望雷峰塔')
  assert.equal(sunset.crowd.source,'unavailable')
  assert.equal(sunset.lakeLevel.heightM,null)
  assert.ok(sunset.tidalAlignment>.9)
  assert.ok(getScenicTelemetry(xihuTime('2026-09-19',720)).tidalAlignment<.1)
  const input={lakeLevel:{heightM:7.4,observedAt:day.sunrise,provider:'fixture'},crowd:{provider:'fixture',count:81,observedAt:day.sunrise},
    weather:{observedAt:day.sunrise,humidityPct:97,visibilityM:1200,windSpeedMs:1}}
  assert.equal(getScenicTelemetry(day.sunrise,input).sudiMistLikely,true)
  assert.equal(getScenicTelemetry(day.sunrise,input).crowd.count,81)
  assert.equal(getScenicTelemetry(day.sunrise,input).lakeLevel.heightM,7.4)
  assert.equal(getScenicTelemetry(at,input).lakeLevel.heightM,null)
  assert.equal(getScenicTelemetry(at,input).crowd.count,null)
  assert.equal(getScenicTelemetry(at,input).sudiMistLikely,null)
  assert.equal(getScenicTelemetry(day.sunrise-1,input).crowd.source,'unavailable')
})

test('24-hour timeline is synchronous with cached daily events', t => {
  const day=getLightWindows(at)
  const start=performance.now()
  for (let i=0;i<1440;i++) {
    const state=getScenicTelemetry(day.midnight+i*minute)
    assert.equal(state.day,day)
    for (const light of [state.sun,state.moon]) {
      near(Math.hypot(...light.direction),1,1e-10)
      assert.ok(light.azimuthDeg>=0 && light.azimuthDeg<360)
    }
  }
  t.diagnostic('1,440 one-minute frames in '+(performance.now()-start).toFixed(2)+' ms on this machine')
})

function payload(time=at) {
  return {
    utc_offset_seconds:28800,
    current:{time:time/1000,temperature_2m:17.3,weather_code:45,wind_speed_10m:3,
      cloud_cover:80,visibility:800,relative_humidity_2m:96,precipitation:1.2},
    daily:{sunrise:[xihuTime('2026-09-25',349)/1000],sunset:[xihuTime('2026-09-25',1073)/1000]},
  }
}

const ok = doc => ({ok:true,status:200,json:async()=>doc})
const offline = () => { throw new Error('offline fixture') }
const client = (fetcher, storage=null, now=()=>at) => createWeatherClient({fetcher,storage,now})
function checkFallback(state, reason) {
  assert.equal(state.source,'offline-fallback')
  assert.equal(state.reason,reason)
  assert.equal(state.daylightSource,'calculated')
  assert.equal(state.weather,null)
  assert.ok(state.sunrise < state.sunset)
  assert.ok(state.sun.direction.every(Number.isFinite))
}

test('Mocked weather mapping, single flight, memory + storage, expiry and retry cooldown',async()=>{
  let calls=0, time=at, raw
  const storage={getItem:()=>raw, setItem:(_,value)=>{raw=value}}
  const fetcher=async url=>{
    assert.equal(url,OPEN_METEO_URL)
    calls++
    if (calls!==1) offline()
    return ok(payload())
  }
  const get=client(fetcher,storage,()=>time)
  const states=await Promise.all(Array.from({length:10},()=>get()))
  assert.equal(calls,1)
  const s=states[0]
  assert.equal(s.source,'live')
  assert.equal(s.weather.temperatureC,17.3)
  assert.equal(s.daylightSource,'open-meteo')
  assert.equal(s.preset,'noon')
  assert.equal(s.windFactor,.25)
  assert.equal(s.cloudFactor,.8)
  assert.equal(s.precipitation,.6)
  assert.ok(s.fogDensity>.65)
  assert.equal(s.sunrise,xihuTime('2026-09-25',349))
  time+=5*minute
  const cached=await get()
  assert.equal(cached.source,'cached')
  assert.notEqual(cached.sun.azimuthDeg,s.sun.azimuthDeg)
  assert.equal((await client(fetcher,storage,()=>time)()).source,'cached')
  assert.equal(calls,1)
  time+=6*minute
  const stale=await get()
  assert.equal(stale.source,'cached')
  assert.equal(stale.reason,'network')
  await get()
  assert.equal(calls,2)
  time+=180*minute
  checkFallback(await get(),'network')
  assert.equal(calls,3)
})

test('Crossing CST midnight invalidates yesterday even within 10 minutes',async()=>{
  let time=xihuTime('2026-09-25',1439),calls=0
  const get=client(async()=>++calls===1 ? ok(payload(time)) : offline(),null,()=>time)
  const night=await get()
  assert.equal(night.source,'live')
  assert.ok(night.isNight)
  assert.equal(night.directLight,0)
  time+=2*minute
  const next=await get()
  checkFallback(next,'network')
  assert.ok(next.sunrise>time && calls===2)
})

test('Network, 429, broken storage, corrupted payloads and premature data',async()=>{
  let calls=0
  const denied={getItem:offline,setItem:offline}
  const blocked=client(async()=>{calls++;return {ok:false,status:429}},denied)
  checkFallback(await blocked(),'http-429')
  checkFallback(await blocked(),'http-429')
  assert.equal(calls,1)
  assert.equal((await client(async()=>ok(payload()),denied)()).source,'live')
  for (const raw of ['{','null','{}','[]','{"fetchedAt":1}']) {
    checkFallback(await client(offline,{getItem:()=>raw,setItem:offline})(),'network')
  }
  const invalidJson=async()=>new Response('{"current":', {status:200})
  checkFallback(await client(invalidJson)(),'invalid-response')
  const broken=payload()
  broken.daily.sunset[0]=broken.daily.sunrise[0]
  for (const doc of [null,{},[],broken,{...payload(),daily:{}},{...payload(),utc_offset_seconds:0},
    ...[{weather_code:999},{wind_speed_10m:-1},{visibility:null},{temperature_2m:NaN},
      {cloud_cover:'90'},{relative_humidity_2m:101},{precipitation:Infinity},{time:'no'}]
      .map(bad=>({...payload(),current:{...payload().current,...bad}}))]) {
    checkFallback(await client(async()=>ok(doc))(),'invalid-response')
  }
  checkFallback(await client(async()=>ok(payload(at-3600000)))(),'stale-response')
  checkFallback(await client(async()=>ok(payload(at+3600000)))(),'stale-response')
})

test('3.5 s deadline aborts both a hung fetch and a stalled JSON body',async t=>{
  assert.equal(WEATHER_TIMEOUT_MS,3500)
  const signals=[]
  const never=new Promise(()=>{})
  const hung = mode => client(async(_url,{signal})=>{
    signals.push(signal)
    return mode==='body' ? ok(never) : never
  })()
  const start=performance.now()
  const states=await Promise.all([hung('body'),hung('fetch')])
  const elapsed=performance.now()-start
  for (const state of states) checkFallback(state,'timeout')
  assert.equal(signals.length,2)
  assert.ok(signals.every(signal=>signal.aborted))
  assert.ok(elapsed>=3450 && elapsed<5500)
  t.diagnostic('Wall time '+elapsed.toFixed(1)+' ms')
})

test('Open-Meteo live probe (fresh client, no storage, real network)',async t=>{
  const start=performance.now()
  let status
  const fetcher=async (url,init)=>{
    const response=await fetch(url,init)
    status=response.status
    return response
  }
  const state=await createWeatherClient({storage:null,fetcher})()
  const note=['Open-Meteo',new Date(state.at).toISOString(),status ?? 'no HTTP response',state.source,
    state.reason || '',(performance.now()-start).toFixed(0)+' ms'].join(' ')
  t.diagnostic(note)
  if (state.source!=='live') {
    checkFallback(state,state.reason)
    assert.ok(['network','timeout'].includes(state.reason) || /^http-(429|403|5\d\d)$/.test(state.reason),
      'Unexpected API response: '+note)
    if (process.argv.includes('--require-live')) assert.fail(note)
    return t.skip('No live measurements. '+note)
  }
  assert.equal(status,200)
  assert.ok(Math.abs(Date.now()-state.weather.observedAt)<=45*minute)
  assert.equal(state.daylightSource,'open-meteo')
  t.diagnostic('Observed '+JSON.stringify(state.weather))
})
