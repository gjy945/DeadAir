import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'

// 断纹沿着面具真实的曲面走。环向与纵向投影都取雕塑的原始顶点，避免近看时裂缝飘在釉面前。
export function fracture(mask, variant, brute = false) {
  const position = mask.geometry.attributes.position
  const cols = 145,
    rows = position.count / cols
  const minY = position.getY(0),
    maxY = position.getY((rows - 1) * cols)
  const pts = [],
    rgb = [],
    index = [],
    uv = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    d = new T.Vector3()
  const at = (t, u) => {
    const x = Math.min(cols - 1.001, Math.max(0, (0.5 + t / (2 * Math.PI)) * (cols - 1)))
    const y = Math.min(rows - 1.001, Math.max(0, ((u - minY) / (maxY - minY)) * (rows - 1)))
    const i = Math.floor(x),
      j = Math.floor(y),
      k = cols * j + i
    a.fromBufferAttribute(position, k)
    b.fromBufferAttribute(position, k + 1)
    c.fromBufferAttribute(position, k + cols)
    d.fromBufferAttribute(position, k + cols + 1)
    a.lerp(b, x - i)
    c.lerp(d, x - i)
    a.lerp(c, y - j)
    return a
  }
  const clip = (v) => Math.max(-1.36, Math.min(1.36, v))
  const mark = (x, y, dx, dy, n, width, v) => {
    let last
    const branch = []
    for (let k = 0; k <= n; k++) {
      const t = k / n
      if (y < minY + 0.001 || y > maxY - 0.002 || Math.abs(x) > 1.37) break
      const zig = (random(k, v, 103) - 0.5) * 0.048
      const delta = (0.00015 + width * Math.pow(1 - t, 0.62)) * (0.78 + random(k, v, 623) * 0.56)
      const head = pts.length / 3
      const hue = random(v, k, 64)
      for (const s of [-1, 0, 1, 2]) {
        const p = at(clip(x + zig + s * delta * 7.41), y)
        pts.push(p.x + 0.000713 * Math.sin(x), p.y, p.z + 0.000894 * Math.cos(x))
        const f = s === -1 ? 0.14 + hue * 0.06 : s === 0 ? 0.017 : s === 1 ? 0.03 : 0.346 + hue * 0.24
        rgb.push(f, f * (s === 0 ? 0.44 : 0.79), f * (s < 1 ? 0.23 : 0.63))
        uv.push(s / 3 + 0.33, t)
      }
      if (last != null)
        for (let j = 0; j < 3; j++) {
          const i = last + j
          index.push(i, i + 1, i + 4, i + 1, i + 5, i + 4)
        }
      last = head
      if (k === Math.round(n * 0.43)) branch.push([x, y])
      x += dx + (random(k, v, 711) - 0.5) * 0.071
      y += dy * (0.723 + random(k, v, 427) * 0.55)
    }
    return branch[0]
  }
  const side = variant % 2 ? 1 : -1
  const branch = mark(
    side * (0.45 + 0.089 * variant),
    0.241,
    -side * 0.016,
    -0.0057,
    brute ? 39 : 48,
    0.00052,
    22 + variant,
  )
  if (branch) mark(...branch, -side * 0.046, -0.0042, 14, 0.00031, 37 + variant)
  const b2 = mark(-side * 0.65, 0.107, -side * 0.009, -0.0045, brute ? 22 : 41, 0.00074, 56 + variant)
  if (b2) mark(...b2, side * 0.042, -0.0029, 11, 0.00034, 82 + variant)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, side: T.DoubleSide }))
  mask.parent.add(m)
}
