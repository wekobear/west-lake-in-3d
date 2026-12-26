import * as T from 'three'
import {createAtmosphere, createWaterShader, createSkyAtmosphere, createWeatherParticles,
  createScrollPostFx, PRESETS} from '../modules/visuals/atmosphere/index.js'
import {solarPosition, sceneToWgs84} from '../modules/services/xihuApi/index.js'
import {mountSongCinemaUI} from '../modules/ui/songCinema/index.js'
import {season, sunlight, weather} from '../sky.js'
import {setCanopySun} from '../grove.js'
import {chapters, chapterFor} from './content.js'
import {readWeather, lightFor, presets} from './weather.js'
import {shotFor, dataShot, fly, subjects} from './camera.js'
import {Landmarks} from './models.js'
import {makeTrails} from './trails.js'
import {openBook} from './book.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const smooth = T.MathUtils.smoothstep
const mix = T.MathUtils.lerp
const ids = chapters.map(c=>c.id)

export class SongWorld {
  constructor(view) {
    this.v = view
    this.layers = {landmarks:true, buildings:true, routes:false, particles:true, depth:true}
    this.mode = 'aerial'
    this.air = createAtmosphere()
    this.sky = createSkyAtmosphere(this.air)
    this.particles = createWeatherParticles(this.air)
    this.scroll = createScrollPostFx(this.air,{samples:2, fog:.43, bloom:.13, tiltShift:.55})
    this.water = createWaterShader(this.air,{basin:view.basin.texture,reflectionWidth:view.guide.high?1024:576})
    this.water.attach(view.basin.surface)
    view.scene.add(this.sky.mesh,this.particles.mesh)
    this.models = new Landmarks(view,()=>this.invalidate())
    this.mirrorEye = new T.Matrix4()
    this.ui = mountSongCinemaUI(view.canvas.parentElement,{
      chapters,
      initial:{layers:this.layers},
      onRead:()=>openBook(this),
      onFlyTo:(chapter,flight)=>{
        const tween = this.select(chapter.id,flight.durationMs)
        flight.signal.addEventListener('abort',()=>{
          if (view.tween === tween) view.tween = null
        },{once:true})
      },
      onHome:()=>{
        this.mode='aerial'
        this.select(null,1500)
      },
      onViewChange:mode=>{
        this.mode = mode
        if (!this.current && mode==='aerial') {
          view.camera.fov=46
          view.camera.updateProjectionMatrix()
          this.manual=true
          view.overview()
        } else this.select(this.current?.id,1300)
      },
      onAtmosphereChange:key=>this.setLight(key),
      onTimeChange:minute=>this.setLight(this.keyName,minute),
      onLayerChange:(key,value)=>this.setLayer(key,value),
      getWeather:async()=>this.report=await readWeather(),
      onWeatherChange:current=>{
        if (!current || !this.report?.weather) {
          if (this.live) this.setLight(this.keyName)
          return
        }
        const w=this.report.weather
        const key = /雪/.test(current.condition)?'snow':w.precipitationMm>0||/雨|雾/.test(current.condition)?'rain':
          this.report.preset==='dusk'?'sunset':'lotus'
        this.setLight(key,undefined,this.report)
      },
      getCoordinates:()=>{
        const {lon,lat}=sceneToWgs84(view.camera.position.toArray())
        return {longitude:lon,latitude:lat}
      },
      captureFrame:()=>{
        view.basin.paint(true)
        try { this.draw(performance.now()) } finally { view.basin.paint(false) }
        return view.canvas
      }
    })
    // A moving browser toolbar can resize dvh without a window resize event.
    const size = new T.Vector2()
    this.sizing = new ResizeObserver(() => {
      view.renderer.getSize(size)
      if (view.canvas.clientWidth !== size.x || view.canvas.clientHeight !== size.y) view.onResize()
    })
    this.sizing.observe(view.canvas)
    document.body.classList.add('song-world')
    Object.assign(view.controls,{minPolarAngle:.05,maxPolarAngle:2.12,minDistance:3,maxDistance:12500})
    for (const hit of view.hitSpheres) hit.position.fromArray(subjects[hit.userData.spotId])
    this.setLight('sunset')
    this.select(null,0)
  }
  key(e) {
    const i = ids.indexOf(this.current?.id)
    if (e.key==='Escape'||e.key==='0') this.home()
    else if (e.key==='ArrowRight') this.ui.selectScene(ids[(i+1)%10])
    else if (e.key==='ArrowLeft') this.ui.selectScene(ids[i<=0?9:i-1])
    else if (/^[1-9]$/.test(e.key)) this.ui.selectScene(ids[Number(e.key)-1])
    else if (e.key.toLowerCase()==='f') this.v.guide.toggleMode()
    else return
    e.preventDefault()
  }
  interrupt() {
    this.ui.setTour(false)
    this.v.tween = null
    this.manual = true
    this.invalidate()
  }
  home() {
    this.ui.home()
  }
  select(id,duration,pose) {
    this.current = chapters.find(c=>c.id===id)
    this.manual = !!pose
    const view = this.v
    this.loadSubject(id ?? (this.mode==='walk'?'duan':'lei'))
    fly(view,pose ?? shotFor(this.current,this.mode,view.camera.aspect),reduced.matches?0:duration)
    this.invalidate()
    return view.tween
  }
  loadSubject(id) {
    this.models.select(id).catch(error=>{
      if (!this.models.life.signal.aborted) {
        this.modelError = String(error)
        document.querySelector('#toast').textContent = '本景精模读取失败，保留全景模型'
        document.querySelector('#toast').hidden = false
      }
    })
  }
  frame(cam) {
    const chapter = chapterFor(cam.target) ?? (cam.target==='san-tan-shi-ta' ? chapters.find(c=>c.id==='san') : undefined)
    const pose = dataShot(cam,this.v)
    if (chapter) this.ui.selectScene(chapter.id)
    else this.ui.home()
    this.select(chapter?.id,1600,pose)
    this.cameraId = cam.id
  }
  resize() {
    if (!this.manual) fly(this.v,shotFor(this.current,this.mode,this.v.camera.aspect),0)
    this.invalidate()
  }
  invalidate() {
    this.v.dirty = this.reflect = true
  }
  setLayer(key,visible) {
    this.layers[key] = visible
    if (key==='landmarks') this.models.show(visible)
    if (key==='routes') {
      if (!this.trails) {
        this.trails = makeTrails()
        this.v.scene.add(this.trails)
      }
      this.trails.visible = visible
    }
    this.particles.mesh.visible = this.layers.particles
    this.invalidate()
  }
  setLight(key,minute,live) {
    const u = this.air.uniforms
    const {rise,set,at,minute:value} = lightFor(key,minute,live)
    const profile = PRESETS[presets[key]]
    const transition = this.keyName && !reduced.matches ? minute==null?850:95 : 0
    this.live = live
    this.minute = value
    this.keyName = key
    this.solar = solarPosition(at)
    this.ui.setSky(key,value,rise,set,!!live)
    this.change = {
      start:performance.now(), duration:transition, dir:sunlight.value.clone(),
      next:new T.Vector3(...this.solar.direction),
      wind: u.windSpeed.value, toWind:live?.weather.windSpeedMs ?? profile.windSpeed,
      haze:u.haze.value, toHaze:live ? .12+.77*live.cloudFactor : profile.haze,
      mist:u.mistColor.value.clone(), density:u.mistDensity.value, rain:weather.value.x
    }
    this.invalidate()
  }
  update(now) {
    const v=this.v
    const c=this.change
    const u=this.air.uniforms
    if (c) {
      const t=c.duration?smooth(now-c.start,0,c.duration):1
      const dir=sunlight.value.lerpVectors(c.dir,c.next,t)
      dir.y+=t*(1-t)*Math.max(0,-c.dir.dot(c.next))*1.6
      dir.normalize()
      this.air.update(now*.001,{weather:presets[this.keyName],timeOfDay:this.minute/60,
        sunDirection:dir,windSpeed:mix(c.wind,c.toWind,t),reducedMotion:reduced.matches})
      u.haze.value=mix(c.haze,c.toHaze,t)
      u.mistColor.value.lerp(c.mist,1-t)
      u.mistDensity.value=mix(c.density,u.mistDensity.value*(this.live ? .8+this.live.fogDensity : 1),t)
      const night=1-smooth(dir.y,-.16,.075)
      const wet=mix(c.rain,this.keyName==='rain'?1:0,t)
      const low=1-smooth(dir.y,.025,.43)
      const dusk=dir.x<0 ? low*(1-wet) : 0
      const dawn=(1-dusk)*Math.max(wet*.8,low)
      weather.value.set(wet,night,0)
      season.value.set(dawn,1-dawn-dusk,dusk)
      const {sunLamp,sky,fill}=v.daylight
      sunLamp.position.copy(sunLamp.target.position).addScaledVector(dir,v.radius*2)
      sunLamp.color.setRGB(1,.95-.48*dusk,.85-.67*dusk)
      sunLamp.intensity=dir.y<=0?0:2.4*(1-.84*wet)*(1-night)*(this.live?.directLight??1)
      sky.color.setRGB(.84+.15*dusk-.55*night,.94-.16*dusk-.56*night,1-.31*dusk)
      sky.groundColor.setRGB(.36,.31,.25)
      sky.intensity=(1.58-.27*wet)*(1-.8*night)
      fill.intensity=.47*(1-.8*night)
      v.scene.background.copy(u.mistColor.value)
      v.scene.fog.color.copy(v.scene.background)
      v.renderer.toneMappingExposure=1.02-.11*dusk
      setCanopySun(dir)
      if (t===1) this.change=null
      this.invalidate()
    } else this.air.update(now*.001)
    weather.value.z=u.elapsed.value
    if (this.layers.routes) for (const m of this.trails.children) {
      if (m.userData.route) m.position.fromArray(m.userData.route.sample(u.elapsed.value/90%1))
    }
    if (v.camera.position.y<1.65) { v.camera.position.y=1.65; v.camera.lookAt(v.controls.target) }
    v.camera.updateMatrixWorld()
  }
  draw(now) {
    const {camera,scene,renderer} = this.v
    if (!this.mirrorEye.equals(camera.matrixWorld) || this.fov!==camera.fov) this.reflect=true
    if (this.reflect && (!this.v.tween || !this.lastMirror || now-this.lastMirror>45)) {
      if (this.trails) this.trails.visible=false
      try { this.water.renderReflection(renderer,scene,camera) }
      finally { if (this.trails) this.trails.visible=this.layers.routes }
      this.reflect=false
      this.mirrorEye.copy(camera.matrixWorld)
      this.lastMirror=now
      this.fov=camera.fov
    }
    if (this.layers.depth) this.scroll.render(renderer,scene,camera)
    else renderer.render(scene,camera)
  }
  dispose() {
    const v=this.v
    this.sizing.disconnect()
    this.ui.destroy()
    this.water.dispose()
    this.sky.dispose()
    this.particles.dispose()
    this.scroll.dispose()
    this.models.dispose()
    if (this.trails) {
      this.trails.removeFromParent()
      this.trails.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    }
    v.daylight.id=null
    v.controls.minPolarAngle=.1
    v.song=null
    document.body.classList.remove('song-world')
  }
}
