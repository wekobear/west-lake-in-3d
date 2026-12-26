import * as T from 'three'
import { getRoute } from '../modules/services/xihuApi/index.js'

// Three coloured tracks on arc-length sampled paths, kept out of the mirror.
export function makeTrails() {
  const group = new T.Group()
  group.name = '湖滨游船 · 苏白两堤 · 北山绿道'
  for (const [id,color] of [['boat',0xffcd68],['walk',0x65ffe0],['cycle',0xff9570]]) {
    const route = getRoute(id)
    const points = Array.from({length:521},(_,i)=>new T.Vector3(...route.sample(i/520)))
    const path = new T.CatmullRomCurve3(points)
    const material = new T.MeshBasicMaterial({color,transparent:true,opacity:.94,depthTest:false,depthWrite:false})
    const line = new T.Mesh(new T.TubeGeometry(path,600,1.7,5,false),material)
    line.name = id
    line.renderOrder = 15
    group.add(line)
    const marker = new T.Mesh(new T.SphereGeometry(7,12,8),material)
    marker.renderOrder = 16
    marker.name = id+' · 位置'
    marker.userData.route = route
    group.add(marker)
  }
  return group
}
