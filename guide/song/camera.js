import { Vector3 as V, MathUtils } from 'three'
import { wgs84ToScene } from '../modules/services/xihuApi/index.js'
import { chapterFor, landmark } from './content.js'

// Surveyed from the actual R62 placements. The fitted hall is not the OSM
// pin, the three lanterns are not the landing, and Su frames Yingbo Bridge.
export const subjects = {
  duan:[676.67,2.9,-1762.72], su:[-126.74,3.2,1335.26], lei:[482.67,54,1232.05],
  san:[-23.39,1.2,612.11], ping:[-22.27,4.4,-875.4]
}
// Offsets from subject towards clear water. An individual view preserves
// the subject while changing distance, angle of elevation and lens.
const offsets = {
  duan:[66,14,53], su:[149,46,66], lei:[571,66,-307], san:[-54,9,-73],
  ping:[36,19,80], qu:[252,118,160], hua:[261,116,-170], liu:[-352,134,50],
  shuang:[1710,385,500], nan:[-108,177,-660]
}
const point = ([lat,lon], elevationM) => new V(...wgs84ToScene({lon,lat,elevationM}))
export function targetFor(place) {
  const id = chapterFor(place.id)?.id
  if (subjects[id]) return new V(...subjects[id])
  if (place.id === 'san-tan-shi-ta') return new V(...subjects.san)
  if (id === 'shuang') return point(landmark('nan-gao-feng').coord,238)
  return point(place.coord,place.elevation.modelM)
}
export function shotFor(chapter, mode, aspect) {
  const portrait = aspect < .85
  if (!chapter) {
    if (mode === 'boat') return [[980,6,650],[483,53,1232],42]
    if (mode === 'walk') return [[722,10,-1704],[677,3,-1763],51]
    return portrait ? [[1252,145,907],[436,45,1163],53] : [[1280,139,661],[330,28,970],37]
  }
  const {id, place} = chapter
  const aim = targetFor(place)
  const offset = new V(...offsets[id])
  if (mode === 'boat') {
    offset.multiplyScalar(.93)
    offset.y = subjects[id] ? 5-aim.y : offset.y*.6
    if (id==='lei') offset.set(738,-36,-432)
    if (id==='su') offset.set(62,2.5,12)
  } else if (mode === 'walk') {
    offset.multiplyScalar(.58).applyAxisAngle(new V(0,1,0),.3)
    offset.y = subjects[id] ? Math.max(5,aim.y*.45)-aim.y : offset.y*.84
    if (id==='lei') offset.set(88,19,155)
    if (id==='duan') offset.set(48,3.6,39)
  }
  // The east bank sits directly behind this water-level position.
  if (portrait && !(mode==='boat' && id==='lei')) {
    offset.x *= 1.33
    offset.z *= 1.33
  }
  return [aim.clone().add(offset).toArray(),aim.toArray(),portrait ? 53 : id === 'lei' ? 32 : 37]
}
// Minimum eye elevation above the R47 lake plane from ray tests against
// lake.glb and the regional buildings. Preserve the recorded horizontal
// position and lens. The original survey stays in xihuScenicData.
const clearHeight = {
  'cam-pinghu-baidi':23, 'cam-duanqiao-north':21, 'cam-liulang-leifeng':21,
  'cam-liulang-qianwang':18, 'cam-huagang-yingbo':32, 'cam-shuangfeng-stele':27,
  'cam-nanping-gate':64, 'cam-nanping-lake':108, 'cam-santan-ting':18,
  'cam-santan-huagang':28, 'cam-wanghulou':27
}
export function dataShot(cam, view) {
  const aim = targetFor(landmark(cam.target))
  const eye = point(cam.eye,cam.eyeAltM)
  // Move over local foliage and rooftops in the R47 approximation.
  const h = view.groundAt(eye.x,eye.z)
  eye.y = Math.max(eye.y, (h ?? 0)+8, clearHeight[cam.id] || 0)
  if (eye.distanceTo(aim) < 30) eye.z += 45
  return [eye.toArray(),aim.toArray(),cam.fovDeg]
}
export function fly(view, [eye,aim,fov], ms) {
  const {camera,controls} = view
  const dest = new V(...eye), center = new V(...aim)
  const damping = controls.enableDamping
  controls.enableDamping = false
  controls.update()
  controls.enableDamping = damping
  if (ms) {
    view.tweenCamera(dest,center,ms)
    Object.assign(view.tween,{fromFov:camera.fov,toFov:fov})
    // Lift long crossings above both the island canopy and pagoda.
    if (camera.position.distanceTo(dest)>230) view.tween.drift.y = Math.max(view.tween.drift.y,125)
  } else {
    view.tween = null
    camera.position.copy(dest)
    controls.target.copy(center)
    camera.fov = fov
    controls.update()
  }
  camera.near = MathUtils.clamp(dest.y*.01,.12,2)
  camera.updateProjectionMatrix()
  view.dirty = true
}
