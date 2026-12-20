import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'

const pi = Math.PI
const bounded = (a, lo, hi) => Math.min(hi, Math.max(a, lo))
function rim(t, lower, out) {
  const a = t * 1.31
  out.set(
    Math.sin(a) * 0.116,
    (lower ? -0.011 : -0.004) - 0.014 * t * t + (lower ? 1 : -1) * 0.003 * Math.cos(t * 13),
    (lower ? 0.157 : 0.172) - 0.069 * t * t,
  )
  return out
}
// 断开的瓷面之间是随下颌转动而展开的弧形内壁。齿根和铆钉留在各自的骨骼上。
export function jawLining(head, jaw, tex) {
  const enamel = new T.MeshStandardMaterial({
    vertexColors: true,
    normalMap: tex['brown_leather-n'],
    normalScale: new T.Vector2(0.142, 0.185),
    roughness: 0.411,
    roughnessMap: tex['leather_white-arm'],
    side: T.DoubleSide,
  })
  const gums = new T.MeshStandardMaterial({
    color: 0x582a1f,
    map: tex.brown_leather,
    normalMap: tex['brown_leather-n'],
    normalScale: new T.Vector2(0.65, 0.76),
    roughness: 0.539,
  })
  for (const part of [head, jaw]) {
    const lower = part === jaw
    const root = []
    for (let i = 0; i <= 22; i++) {
      const q = rim(i / 11 - 1, lower, new T.Vector3())
      q.z += 0.01
      q.y += lower ? -0.003 : 0.004
      root.push(q)
    }
    const gum = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(root), 55, 0.0118, 10), gums)
    part.add(gum)
    const teeth = []
    for (let k = -7; k <= 7; k++) {
      if (((k === 4 || k === -1) && lower) || (k === -5 && !lower)) continue
      const u = (k + (lower ? 0.365 : -0.08)) / 7.8
      const fang = Math.abs(k) === 3,
        wide = Math.abs(k) < 3
      const h = (fang ? 0.029 : 0.015) + (lower ? 0.001 : 0.002) + random(k, 11, lower ? 2 : 3) * 0.009
      const r = (wide ? 0.009 : 0.0074) + 0.0016 * random(k, 71)
      const point = (fang ? 0.26 : wide ? 0.88 : 0.62) * r
      const g = new T.CylinderGeometry(lower ? point : r, lower ? r : point, h, 9, 4)
      const pos = g.attributes.position
      const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
      for (let j = 0; j < pos.count; j++) {
        const v = bounded(0.5 + ((lower ? 1 : -1) * pos.getY(j)) / h, 0, 1)
        const jitter = random(j, k, 43) - 0.5
        const x = pos.getX(j),
          z = pos.getZ(j)
        pos.setX(j, x * (1 + 0.095 * Math.sin(v * pi)) + 0.00047 * jitter)
        pos.setZ(j, z * 0.67 + 0.0045 * Math.sin(v * 2.65) - 0.0031 * v * v)
        pos.setY(j, pos.getY(j) + 0.0012 * jitter)
        const shade = (0.145 + 0.441 * v) * (0.57 + 0.26 * random(k, 17) + 0.09 * jitter)
        colors.setXYZ(j, shade, shade * (0.54 + 0.188 * v), shade * (0.262 + 0.156 * v))
      }
      g.computeVertexNormals()
      g.setAttribute('color', colors)
      const at = rim(u, lower, new T.Vector3())
      g.rotateX(lower ? -0.2 : 0.093)
      g.rotateZ((random(k, 6) - 0.53) * 0.314)
      g.rotateY(u * 0.795)
      g.translate(at.x, at.y + (lower ? 1 : -1) * h * 0.256, at.z + 0.009)
      teeth.push(g)
    }
    const mesh = new T.Mesh(mergeGeometries(teeth), enamel)
    part.add(mesh)
    for (const g of teeth) g.dispose()
  }
  const n = 68,
    m = 18,
    total = (n + 1) * (m + 1)
  const geo = new T.BufferGeometry(),
    coords = new T.BufferAttribute(new Float32Array(total * 3), 3)
  const vtx = new T.BufferAttribute(new Float32Array(total * 3), 3)
  const uv = new T.BufferAttribute(new Float32Array(total * 2), 2)
  const tri = []
  for (let row = 0; row <= m; row++)
    for (let i = 0; i <= n; i++) {
      const j = row * (n + 1) + i
      const t = (i / n) * 2 - 1,
        v = row / m
      const fold = (0.06 + 0.16 * Math.abs(t)) * (1 - Math.sin(v * pi) * 0.84)
      const shadow = fold * (0.886 + 0.166 * Math.sin(t * 43 + v * 8))
      vtx.setXYZ(j, shadow, shadow * 0.27, shadow * 0.196)
      uv.setXY(j, t * 0.8, v * 0.88)
      if (row < m && i < n) tri.push(j, j + n + 1, j + 1, j + 1, j + n + 1, j + n + 2)
    }
  coords.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', coords)
  geo.setAttribute('color', vtx)
  geo.setAttribute('uv', uv)
  geo.setIndex(tri)
  const wall = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      map: tex.brown_leather,
      normalMap: tex['brown_leather-n'],
      roughness: 0.971,
      envMapIntensity: 0.02,
      side: T.DoubleSide,
    }),
  )
  wall.frustumCulled = false
  head.add(wall)
  const top = new T.Vector3(),
    bottom = new T.Vector3(),
    p = new T.Vector3()
  function flex() {
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 2 - 1
      rim(t, false, top)
      rim(t, true, bottom).applyQuaternion(jaw.quaternion).add(jaw.position)
      for (let row = 0; row <= m; row++) {
        const v = row / m
        const trough = Math.sin(v * pi) * (1 - t * t)
        p.copy(top).lerp(bottom, v)
        p.z -= trough * (0.099 + 0.008 * Math.sin(t * 13.4 + v * 4))
        p.z += 0.0019 * Math.cos(t * 49 + v * 3.4) * Math.abs(t)
        p.x += trough * Math.cos(v * 6) * 0.0026
        coords.setXYZ(row * (n + 1) + i, p.x, p.y, p.z)
      }
    }
    coords.needsUpdate = true
    geo.computeVertexNormals()
  }
  flex()
  return flex
}
