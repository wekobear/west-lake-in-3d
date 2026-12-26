// The GLB archive is paged by material. Reuse the original decoder, matrix
// table and GPU objects. A selection only brings in the current subject.
import {Vector3} from 'three'
import {dawnAir} from '../air.js'
import {subjects} from './camera.js'

const layers = {duan:'bridge', lei:'tower', san:'pools', su:'arch', ping:'hall'}
export class Landmarks {
  constructor(view, refresh) {
    this.view = view
    this.refresh = refresh
    this.groups = new Map()
    this.original = new Map()
    this.trees = []
    this.loading = new Map()
    this.life = new AbortController()
    this.ready = view.guide.assets.init().then(() => {
      if (this.life.signal.aborted) return
      const {model} = view.guide.assets
      const names = new Map()
      for (const [id, name] of model.items) {
        const layer = model.src[id].layer
        if (Object.values(layers).includes(layer)) names.set(model.names[name],layer)
      }
      view.glb.traverse(o => {
        const name = o.userData.name || o.name
        if (o.visible && (name === '同位树冠' || name.startsWith('南阶 · 植') || o.isInstancedMesh && name.startsWith('同位实例 '))) this.trees.push(o)
        const layer = names.get(name)
        if (layer && o.visible) this.original.set(o,layer)
      })
      this.show()
    })
  }
  async select(id) {
    this.id = id
    this.show()
    const {signal} = this.life
    await this.ready
    if (signal.aborted || this.id !== id || !layers[id] || this.groups.has(id)) return
    if (!this.loading.has(id)) {
      this.loading.set(id,this.build(id,signal).finally(()=>this.loading.delete(id)))
    }
    return this.loading.get(id)
  }
  async build(id,signal) {
    const assets = this.view.guide.assets
    const plan = new Map()
    plan.labels = new Map()
    for (const [mesh, name, , start, count] of assets.model.items) {
      if (assets.model.src[mesh].layer !== layers[id]) continue
      if (!plan.has(mesh)) {
        plan.set(mesh, [])
        plan.labels.set(mesh,new Set())
      }
      plan.labels.get(mesh).add(name)
      for (let i = 0; i < count; i++) plan.get(mesh).push(start+i)
    }
    // Use the original four levels of foliage around the camera subject.
    // The overview owns its water, lights, terrain and regional buildings.
    const b = new Vector3(...subjects[id]), a = b.clone().add(new Vector3(35,20,45))
    const bundle = await assets.assemble({spot:id,key:'home',plan,keep:assets.pages(plan),
      a,b,nearOnly:true,current:()=>!signal.aborted,signal})
    if (!bundle || signal.aborted || this.groups.has(id)) return
    const {node} = bundle
    dawnAir(node,false,true)
    this.view.scene.add(node)
    node.updateMatrixWorld(true)
    this.groups.set(id,bundle)
    this.show()
  }
  show(visible = this.visible ?? true) {
    this.visible = visible
    for (const tree of this.trees) tree.visible = !visible || !this.groups.has(this.id)
    for (const [key,{node}] of this.groups) node.visible = visible && key === this.id
    for (const [o,layer] of this.original)
      o.visible = visible && !(this.groups.has(this.id) && layer === layers[this.id])
    this.refresh()
  }
  dispose() {
    this.life.abort()
    for (const tree of this.trees) tree.visible = true
    for (const o of this.original.keys()) o.visible = true
    for (const {node} of this.groups.values()) {
      dawnAir(node,false)
      node.removeFromParent()
      node.traverse(m => { if (m.isInstancedMesh) m.dispose() })
    }
  }
}
