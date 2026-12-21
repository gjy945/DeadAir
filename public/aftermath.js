import * as T from './vendor/three.module.min.js'
import { matchOutput } from './optics.js'
import { receiveRoomLight } from './grounding.js'
import { deck } from './theatre.js'
import { waterDepth } from './features.js'

export const floorAt = (map, p) =>
  map.space ? p.baseY || 0 : map.idx === 8 ? deck(p.x, p.z) : map.idx === 2 ? -waterDepth(p.x, p.z) : 0

// Use the actual technician's bind pose, UVs and cloth. Assign whole triangles by
// majority bone region so small accessories stay with their parent limb.
function fragments(suit) {
  const parts = Array.from({ length: 6 }, () => new T.Group())
  const v = new T.Vector3()
  suit.scene.traverse((m) => {
    if (!m.isMesh) return
    const geo = m.geometry,
      a = geo.attributes
    const positions = new T.BufferAttribute(new Float32Array(a.position.count * 3), 3)
    const region = new Uint8Array(a.position.count)
    for (let i = 0; i < a.position.count; i++) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)
      positions.setXYZ(i, v.x, v.y, v.z)
      const bone = m.skeleton?.bones[a.skinIndex.getX(i)]?.name || ''
      const side = bone.includes('R_') ? 1 : 0
      region[i] = /head|neck/.test(bone) ? 1 : /^leg/.test(bone) ? 4 + side : /[LR]_/.test(bone) ? 2 + side : 0
    }
    const faces = parts.map(() => [])
    const indices = geo.index?.array
    for (let i = 0; i < (indices?.length ?? positions.count); i += 3) {
      const x = indices?.[i] ?? i,
        y = indices?.[i + 1] ?? i + 1,
        z = indices?.[i + 2] ?? i + 2
      faces[region[y] === region[z] ? region[y] : region[x]].push(x, y, z)
    }
    const mat = m.material.clone()
    mat.color.multiplyScalar(0.57)
    mat.side = T.DoubleSide
    faces.forEach((tri, i) => {
      if (!tri.length) return
      const g = new T.BufferGeometry()
      const ids = [...new Set(tri)],
        remap = new Map(ids.map((n, j) => [n, j]))
      for (const [name, src] of Object.entries({ position: positions, uv: a.uv })) {
        if (!src) continue
        const attr = new T.Float32BufferAttribute(new Float32Array(ids.length * src.itemSize), src.itemSize)
        ids.forEach((id, k) => attr.copyAt(k, src, id))
        g.setAttribute(name, attr)
      }
      g.setIndex(tri.map((n) => remap.get(n)))
      g.computeVertexNormals()
      const mesh = new T.Mesh(g, mat)
      mesh.castShadow = mesh.receiveShadow = true
      parts[i].add(mesh)
    })
  })
  return parts.map((body, i) => {
    const root = new T.Group()
    root.add(body)
    body.rotation.x = ((i === 1 ? -1 : 1) * Math.PI) / 2
    body.rotation.z = i === 2 ? 0.19 : i === 3 ? -0.3 : 0
    const bounds = new T.Box3().setFromObject(body, true)
    if (!bounds.isEmpty()) {
      bounds.getCenter(body.position).negate()
      body.position.y = 0.004 - bounds.min.y
    }
    return root
  })
}

function stain() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const ctx = c.getContext('2d')
  let seed = 569
  const next = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  ctx.filter = 'blur(0.9px)'
  for (let i = 0; i < 440; i++) {
    const t = next() * Math.PI * 2,
      r = next() ** 1.8 * 238,
      w = (1 - r / 240) ** 4 * 36 + next() * 3
    ctx.fillStyle = i % 4 ? '#450e08cc' : '#32080785'
    ctx.beginPath()
    ctx.ellipse(256 + Math.cos(t) * r, 256 + Math.sin(t) * r, w * (1 + next()), w, t, 0, Math.PI * 2)
    ctx.fill()
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2.12, 1.73),
    new T.MeshStandardMaterial({
      map,
      roughness: 0.27,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

export function aftermath(scene, map, u) {
  const cache = []
  let parts, pool
  return (s, t) => {
    const bodies = s.remains || []
    for (let i = 0; i < Math.max(cache.length, bodies.length); i++) {
      const b = bodies[i]
      if (!b) {
        cache[i].visible = false
        continue
      }
      if (!cache[i]) {
        parts ??= fragments(map.cast.suit)
        pool ??= stain()
        const group = (cache[i] = new T.Group())
        group.name = 'casualty'
        group.add(...parts.map((o) => o.clone()), pool.clone())
        matchOutput(group)
        receiveRoomLight(group, u)
        scene.add(group)
      }
      const root = cache[i]
      root.visible = true
      const age = Math.max(0, t - b.at)
      root.children.forEach((o, k) => {
        const a = b.parts[k] || b
        o.position.set(a.x, floorAt(map, a) + 0.006, a.z)
        if (k === 6) {
          o.rotation.z = b.yaw
          o.scale.setScalar(Math.min(1, 0.35 + age * 0.36))
        } else {
          o.rotation.y = b.yaw + k * 2.39996
          o.position.y += Math.max(0, 1 - (age / 0.38) ** 2) * (k === 1 ? 1.22 : k < 4 ? 0.85 : 0.4)
        }
      })
    }
  }
}
