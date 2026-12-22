import * as T from './vendor/three.module.min.js'
import { plantGarden } from './garden.js'
// Batch by grove, preserving each original mesh, alpha coverage and material.
// Understorey is visible only as far as it can be seen through the canopy.
export function forest(v) {
  const batches = new Map(),
    base = new T.Object3D()
  function grow(id, x, y, z, h, yaw = 0, lean = 0, width = 1, range = 130) {
    const key =
      id + '-' + Math.floor(x / 52) + '-' + Math.floor(z / 52) + '-' + Math.floor(y / 52) + '-' + range
    if (!batches.has(key)) batches.set(key, { id, list: [], range })
    const k = h / v.size[id].y
    base.scale.set(k * width, k, k * width)
    base.rotation.set(0, yaw, lean, 'YXZ')
    base.position.set(x, y, z)
    base.updateMatrix()
    batches.get(key).list.push(base.matrix.clone())
  }
  plantGarden(grow, (...args) => v.glow(...args))
  v.groves = []
  const temp = new T.Matrix4()
  for (const { id, list, range } of batches.values()) {
    const model = v.assets[id]
    model.updateMatrixWorld(true)
    const group = new T.Group()
    const bounds = new T.Box3()
    model.traverse((b) => {
      if (!b.isMesh) return
      const o = new T.InstancedMesh(b.geometry, b.material, list.length)
      list.forEach((m, i) => o.setMatrixAt(i, temp.multiplyMatrices(m, b.matrixWorld)))
      o.castShadow = o.receiveShadow = true
      o.computeBoundingBox()
      bounds.union(o.boundingBox)
      group.add(o)
    })
    v.groves.push({ bounds, group, range })
    v.root.add(group)
  }
}
