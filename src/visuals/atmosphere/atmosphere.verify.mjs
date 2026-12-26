// No listening socket. Playwright fulfils a private origin entirely from these files.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { chromium } from 'playwright'
import ts from 'typescript'

const dir = fileURLToPath(new URL('.', import.meta.url))
const guide = join(dir, '../../../guide')
const archive = process.env.WESTLAKE_ARCHIVE_GUIDE ??
  '/Volumes/西湖入画 v0.1.1/mac-mini-blender-60-4k-https/outputs/guide'
const out = join(dir, '.evidence')
mkdirSync(out, { recursive: true })
const files = new Map()
const source = createHash('sha256')
for (const name of ['index', 'waterShader', 'skyAtmosphere', 'particlesPostFx']) {
  const code = readFileSync(join(dir, name + '.ts'), 'utf8')
  source.update(code)
  files.set('/' + name + '.js', {
    contentType: 'text/javascript',
    body: ts.transpileModule(code, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
    }).outputText,
  })
}
for (const path of ['three.module.js', 'GLTFLoader.js', 'utils/BufferGeometryUtils.js']) {
  files.set('/' + path, { path: join(guide, 'vendor', path), contentType: 'text/javascript' })
}
for (const [name, type] of [['lake.glb', 'model/gltf-binary'], ['detail/basin.png', 'image/png']]) {
  const path = [guide, archive].map(base => join(base, name)).find(p => existsSync(p))
  if (path) files.set('/' + name, { path, contentType: type })
}
files.set('/', { contentType: 'text/html', body: `<!doctype html>
<link rel="icon" href="data:,">
<script type="importmap">{"imports":{"three":"/three.module.js"}}</script>` })

const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] })
const errors = [], warnings = []
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, reducedMotion: 'no-preference' })
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
    if (message.type() === 'warning') warnings.push(message.text())
  })
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    const entry = url.hostname === 'atmosphere.test' && files.get(url.pathname)
    return entry ? route.fulfill(entry) : route.abort()
  })
  await page.exposeFunction('saveFrame', (name, data) => {
    if (!/^[a-z-]+$/.test(name)) throw Error(name)
    writeFileSync(join(out, name + '.png'), Buffer.from(data.split(',')[1], 'base64'))
  })
  await page.goto('http://atmosphere.test/')
  const result = await page.evaluate(verify, { hasLake: files.has('/lake.glb'), hasBasin: files.has('/detail/basin.png') })
  const report = {
    chrome: browser.version(), sourceSHA256: source.digest('hex'),
    verifierSHA256: createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex'),
    ...result, errors, warnings,
  }
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n')
  console.log(JSON.stringify(report, null, 2))
  if (errors.length || warnings.length) throw Error('Browser diagnostics were not clean')
} catch (error) {
  console.error({ errors, warnings })
  throw error
} finally {
  await browser.close()
}

async function verify({ hasLake, hasBasin }) {
  const T = await import('three')
  const A = await import('/index.js')
  const assert = (ok, why) => { if (!ok) throw Error(why) }
  const canvas = document.createElement('canvas')
  document.body.append(canvas)
  const gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true })
  assert(gl && T.REVISION === '160', 'WebGL2 / Three.js revision mismatch')
  const gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  assert(/Metal.*Apple/.test(gpu) && !/swiftshader|llvmpipe/i.test(gpu), 'Hardware Metal required: ' + gpu)

  // Track handles in addition to Three's info.memory, which omits framebuffers and buffers.
  const alive = {}, created = {}, programs = new Set()
  for (const kind of ['Program','Shader','Texture','Framebuffer','Renderbuffer','VertexArray','Buffer']) {
    const handles = new Set()
    alive[kind] = handles
    created[kind] = 0
    const make = gl['create' + kind].bind(gl), remove = gl['delete' + kind].bind(gl)
    gl['create' + kind] = (...args) => {
      const item = make(...args)
      handles.add(item)
      created[kind]++
      return item
    }
    gl['delete' + kind] = item => { handles.delete(item); remove(item) }
  }
  const compile = gl.compileShader.bind(gl), link = gl.linkProgram.bind(gl)
  gl.compileShader = shader => {
    compile(shader)
    assert(gl.getShaderParameter(shader, gl.COMPILE_STATUS), gl.getShaderInfoLog(shader))
  }
  gl.linkProgram = program => {
    link(program)
    assert(gl.getProgramParameter(program, gl.LINK_STATUS), gl.getProgramInfoLog(program))
    const name = gl.getAttachedShaders(program).map(s => gl.getShaderSource(s)).join('\n')
      .match(/#define SHADER_NAME (WestLake\.\w+)/)?.[1]
    if (name) programs.add(name)
  }
  function contribution(image, background) {
    const delta = new Int16Array(image.length)
    for (let i=0;i<image.length;i++) delta[i]=image[i]-background[i]
    return delta
  }
  const draws = []
  const draw = gl.drawElementsInstanced.bind(gl)
  gl.drawElementsInstanced = (...args) => { draws.push(args[4]); draw(...args) }
  const renderer = new T.WebGLRenderer({ canvas, context: gl })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(46, 1, .35, 16000)
  function resize(w,h) {
    renderer.setSize(w,h)
    camera.aspect = w/h
    camera.updateProjectionMatrix()
  }
  const snapshot = () => ({
    ...renderer.info.memory, programs: renderer.info.programs.length,
    ...Object.fromEntries(Object.entries(alive).map(([name,set]) => [name,set.size])),
  })
  function check(label) {
    const error = gl.getError()
    assert(error === gl.NO_ERROR && !gl.isContextLost(), label + ': GL error ' + error)
  }
  resize(640,360)
  camera.position.set(8,3.4,4)
  camera.lookAt(-90,-6,-10)
  renderer.render(scene,camera)
  const baseline = snapshot()
  const probe = document.createElement('canvas')
  const ctx = probe.getContext('2d', { willReadFrequently: true })
  function pixels() {
    if (probe.width !== canvas.width || probe.height !== canvas.height) {
      probe.width = canvas.width
      probe.height = canvas.height
    }
    ctx.drawImage(canvas,0,0)
    return ctx.getImageData(0,0,probe.width,probe.height).data
  }
  function difference(a,b,from=0,to=1) {
    let changed = 0
    const start = Math.floor(from*a.length/4)*4, end = Math.floor(to*a.length/4)*4
    for (let i=start;i<end;i+=4) {
      if (Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]) > 3) changed++
    }
    return changed
  }

  const a = A.createAtmosphere()
  const u = a.uniforms
  a.update(0,{ timeOfDay: 24 })
  const midnight = u.sunDirection.value.clone()
  a.update(0,{ timeOfDay: 0 })
  assert(midnight.distanceTo(u.sunDirection.value)<1e-8 && u.moonDirection.value.y>0, 'Midnight wrap')
  for (let i=0;i<=96;i++) {
    const last = u.sunDirection.value.clone()
    a.update(0,{ timeOfDay: i/4 })
    assert(last.angleTo(u.sunDirection.value)<.067 && Math.abs(u.moonDirection.value.length()-1)<1e-6, 'Solar/lunar arc')
  }
  const sky = A.createSkyAtmosphere(a)
  const water = A.createWaterShader(a)
  const particles = A.createWeatherParticles(a,{ density:'desktop' })
  const screen = A.createScrollPostFx(a,{samples:4})
  const plane = new T.Mesh(new T.PlaneGeometry(2800,2800,80,80),new T.MeshBasicMaterial())
  plane.rotation.x = -Math.PI/2
  const original = plane.material
  water.attach(plane)
  const ridge = new T.Mesh(new T.ConeGeometry(137,56,12), new T.MeshBasicMaterial({ color:0x1c4c43 }))
  ridge.position.set(-365,0,61)
  scene.add(plane,sky.mesh,ridge,particles.mesh)
  // The fallback sky, borrowed mirror and offscreen composition paths share this fixture.
  const output = new T.WebGLRenderTarget(256,144)
  const plain = A.createScrollPostFx(a)
  renderer.setRenderTarget(output)
  renderer.autoClear = false
  plain.render(renderer,scene,camera)
  water.renderReflection(renderer,scene,camera)
  assert(renderer.getRenderTarget()===output && !renderer.autoClear, 'Offscreen target state')
  const reflected = water.material.uniforms
  const borrowed = A.createWaterShader(a,{ reflection: {
    texture:reflected.mirror.value, projection:reflected.mirrorProjection.value,
  }})
  let disposedExternally = false
  reflected.mirror.value.addEventListener('dispose',()=>{ disposedExternally=true })
  borrowed.attach(plane)
  plain.render(renderer,scene,camera)
  borrowed.dispose()
  assert(plane.material===water.material && !disposedExternally, 'Borrowed resources')
  renderer.setRenderTarget(null)
  renderer.autoClear=true
  plain.dispose()
  output.dispose()
  check('composition')

  const measurements = {}, stills = []
  function frame(t, particlesVisible) {
    a.update(t)
    if (particles.mesh.parent) particles.mesh.visible = particlesVisible
    draws.length = 0
    screen.render(renderer,scene,camera)
    check('capture')
    return pixels()
  }
  for (const weather of Object.keys(A.PRESETS)) {
    a.update(1,{weather})
    const clipping = renderer.clippingPlanes
    water.renderReflection(renderer,scene,camera)
    assert(renderer.getRenderTarget() === null && renderer.clippingPlanes === clipping && plane.visible, 'Mirror state')
    const base = frame(1,false)
    const animated = frame(4,false)
    const skyPixels = difference(base,animated,0,.24)
    const waterPixels = difference(base,animated,.65)
    const lit = frame(4,true)
    const particlePixels = difference(animated,lit)
    const originalDraws = [...draws]
    const late = frame(7,false)
    const laterLit = frame(7,true)
    // Compare only the contribution of particles, independently of the moving water and sky.
    const particleMotion = difference(contribution(lit,animated),contribution(laterLit,late))
    const statePixels = stills.map(old => difference(old,base))
    measurements[weather] = { skyPixels, waterPixels, particlePixels, particleMotion, statePixels, instancedDraws: originalDraws }
    assert(skyPixels>50 && waterPixels>300 && particlePixels>5 && particleMotion>5 && statePixels.every(n=>n>5000)
      && originalDraws.length===1 && originalDraws[0]>0, weather+': '+JSON.stringify(measurements[weather]))
    if (!hasLake) await window.saveFrame(weather,canvas.toDataURL())
    stills.push(base)
  }
  a.update(4,{ weather:'sunset-leifeng' })
  water.renderReflection(renderer,scene,camera)
  const reference = frame(4,false)
  const effectPixels = {}
  for (const key of ['fog','shafts','paper','vignette','tiltShift','bloom']) {
    const value = screen.settings[key]
    screen.settings[key] = key === 'tiltShift' ? 9 : 0
    effectPixels[key] = difference(reference,frame(4,false))
    screen.settings[key] = value
    assert(effectPixels[key]>10,key+' inactive: '+effectPixels[key])
  }
  a.update(4,{ windSpeed: 7 })
  assert(difference(reference,frame(4,false),.65)>300, 'Wind')
  a.update(4,{ windSpeed: A.PRESETS['sunset-leifeng'].windSpeed, sunDirection:new T.Vector3(-1,.31,.21) })
  assert(difference(reference,frame(4,false))>1000, 'Custom light')
  particles.mesh.visible = true
  a.update(4,{ weather:'summer-lotus', timeOfDay:0 })
  water.renderReflection(renderer,scene,camera)
  renderer.render(scene,camera)
  check('direct to screen')
  const night = pixels()
  a.update(4,{ timeOfDay:12 })
  water.renderReflection(renderer,scene,camera)
  renderer.render(scene,camera)
  const noonDelta = difference(night,pixels())
  assert(noonDelta>10000, 'Noon and midnight look the same')
  particles.dispose()
  const mobile = A.createWeatherParticles(a,{ density:'mobile' })
  scene.add(mobile.mesh)
  resize(390,844)
  a.update(5,{weather:'spring-mist'})
  frame(5,false)
  const mobileDraws = [...draws]
  assert(draws.length===1 && draws[0]===1536,'Mobile density')
  a.update(6,{ reducedMotion:true })
  const frozen = frame(6,false)
  const frozenDelta = difference(frozen,frame(50,false))
  assert(frozenDelta===0 && draws.length===0,'Reduced motion')
  mobile.dispose()
  water.dispose()
  assert(plane.material===original, 'Original material not restored')
  for (const obj of [plane,ridge]) {
    obj.removeFromParent()
    obj.geometry.dispose()
    obj.material.dispose()
  }
  a.update(1,{reducedMotion:false})
  const lake = {}
  let allocated = snapshot()
  if (hasLake) {
    const { GLTFLoader } = await import('/GLTFLoader.js')
    const model = (await new GLTFLoader().loadAsync('/lake.glb')).scene
    const basin = hasBasin ? await new T.TextureLoader().loadAsync('/detail/basin.png') : undefined
    let surface
    model.traverse(o => { if (o.material?.name?.startsWith('湖水  |  近涟')) surface=o })
    assert(surface, 'R47 water mesh missing')
    const shader = A.createWaterShader(a,{basin,reflectionWidth:768})
    const field = A.createWeatherParticles(a,{density:'desktop'})
    const sun = new T.DirectionalLight(0xfff2da,1.7)
    const skyLight = new T.HemisphereLight(0xecf6ff,0x988465,1.38)
    scene.add(model,field.mesh,skyLight,sun)
    shader.attach(surface)
    lake.vertices = surface.geometry.attributes.position.count
    lake.basin = !!basin
    resize(960,540)
    const shots = {
      'spring-mist': [[-161.38,2.02,1352.55],[.896,.013,-.444],35],
      'summer-lotus': [[-45.38,1.60,641.51],[.828,-.044,.559],32],
      'sunset-leifeng': [[890,4,1000],[-1,.012,.132],38],
      'winter-snow': [[708,1.32,-1750],[-.951,.047,-.3],32],
    }
    for (const [weather,[eye,dir,fov]] of Object.entries(shots)) {
      camera.fov=fov
      camera.updateProjectionMatrix()
      camera.position.fromArray(eye)
      camera.lookAt(camera.position.clone().add(new T.Vector3(...dir)))
      a.update(3,{weather})
      sun.position.copy(u.sunDirection.value).multiplyScalar(500)
      sun.color.set(weather==='sunset-leifeng'?0xffa365:0xfff2da)
      shader.renderReflection(renderer,scene,camera)
      screen.render(renderer,scene,camera)
      check(weather)
      await window.saveFrame(weather,canvas.toDataURL())
    }
    allocated = snapshot()
    shader.dispose()
    field.dispose()
    basin?.dispose()
    model.traverse(o => {
      if (!o.isMesh) return
      o.geometry.dispose()
      for (const m of [o.material].flat()) m.dispose()
    })
    scene.clear()
  }
  screen.dispose()
  sky.dispose()
  check('dispose')
  const final = snapshot()
  assert(programs.size===4, 'Missing program: '+[...programs].join(','))
  assert(JSON.stringify(baseline)===JSON.stringify(final),'GL resources: '+JSON.stringify({baseline,allocated,final}))
  renderer.dispose()
  return { gpu, three:T.REVISION, measurements, effectPixels, noonDelta, mobileDraws, frozenDelta,
    programs:[...programs], lake, created, baseline, allocated, final }
}
