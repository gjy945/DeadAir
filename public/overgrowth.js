// 从失修的气窗垂下的藤蔓。全部叶片与茎合入所属墙段，随水中倒影和手电一起绘制。
import * as T from './vendor/three.module.min.js'

function foldedLeaf() {
  // 沿主脉折出五裂片，叶尖下垂。双面共享边缘位置，但保留各自法线。
  const v = [],
    idx = []
  const shape = [
    [0, 0, 0.014],
    [0.12, 0.183, 0.082],
    [0.038, 0.341, 0.104],
    [0.288, 0.294, 0.04],
    [0.226, 0.515, 0.073],
    [0.5, 0.396, 0.04],
    [0.44, 0.186, 0.05],
    [0.707, 0.15, 0.017],
    [1, 0, -0.13],
  ]
  const H = shape.length
  for (let face = 0; face < 2; face++) {
    const offset = v.length / 3
    for (const [y, x, z] of shape) {
      v.push(0, -y, 0.035 * Math.sin(y * 3) - y * y * 0.13)
      for (const sign of [-1, 1]) v.push(x * sign, -y, z)
    }
    for (let j = 0; j < H - 1; j++) {
      const a = offset + j * 3
      for (const side of [1, 2]) {
        const first = a + side,
          next = first + 3
        const tri = face === side - 1 ? (x, y, z) => idx.push(x, y, z) : (x, y, z) => idx.push(x, z, y)
        if (j) tri(a, first, a + 3)
        if (j < H - 2) tri(first, next, a + 3)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const leaf = foldedLeaf()
const pigments = [0x514829, 0x454a28, 0x373c20, 0x68602f, 0x63552b, 0x515626, 0x8a7136, 0x57492b]
export function upperSash(batch, tools, i, j, h, seed) {
  if (j !== 5 || i < 7 || i > 17) return
  const { coords } = tools
  const ceiling = h - 0.325
  const origin = coords(0, 0)
  const ip = (u, y, z) => new T.Vector3(origin[0] + u, y, origin[1] + z)
  function strand(points, radius, color) {
    const curve = new T.CatmullRomCurve3(points)
    const stem = new T.TubeGeometry(curve, points.length * 2, radius, 5, false)
    batch.mesh(stem, 0, 0, 0, 1, 1, 1, color)
    stem.dispose()
    return curve
  }
  // 旧软管固定在立梃上，脱开的两枚管卡令中段下垂。
  if (i >= 8 && i <= 11) {
    if (i === 8 || i === 11) {
      const edge = i === 8 ? -1.255 : 1.255
      tools.box(edge, ceiling - 0.101, 0.18, 0.119, 0.236, 0.36, 0x4b4436)
      for (const offset of [0.063, 0.151])
        tools.cyl(edge, ceiling - offset, 0.36, 0.037, 0.047, 0.037, 0x77725f, 0, 0, Math.PI / 2)
    }
    for (let k = 0; k < 2; k++) {
      const control = []
      for (let m = 0; m <= 12; m++) {
        const u = (i - 8 + m / 12) * 2.6,
          t = u / 10.4
        const sag = Math.sin(t * Math.PI)
        control.push(
          ip(
            -1.3 + (2.6 * m) / 12,
            ceiling - 0.05 - 0.09 * k - sag * (1.08 + 0.19 * k) + 0.035 * Math.sin(4 * t * Math.PI),
            0.29 + 0.31 * sag + 0.057 * k,
          ),
        )
      }
      strand(control, k ? 0.008 : 0.014, k ? 0x423933 : 0x2a2923)
    }
  }
  if (![8, 10, 11, 13, 15, 16].includes(i)) return
  let state = (Math.floor(seed * 2147483647) | 1) >>> 0
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const sign = i === 11 || i === 15 ? -1 : 1
  const growth = i === 10 || i === 13 || i === 15 ? 1.16 : 0.54
  const count = 6 + Math.floor(random() * 5)
  for (let k = 0; k < count; k++) {
    const u0 = sign * (1.07 - random() * 0.47),
      drop = growth * (0.7 + 1.67 * random())
    const sweep = sign * (0.09 + random() * 0.91)
    const points = []
    for (let m = 0; m <= 12; m++) {
      const t = m / 12
      const u = u0 - sweep * (1 - Math.exp(-5 * t)) + 0.052 * Math.sin(t * 10 + k) + random() * 0.048
      points.push(
        ip(u, ceiling + 0.14 - drop * t, 0.275 + 0.162 * t + 0.036 * Math.sin(9 * t + k) + 0.067 * random()),
      )
    }
    const curve = strand(points, 0.006 + random() * 0.005, 0x584127)
    const n = Math.ceil(drop * 17)
    for (let a = 0; a < n; a++) {
      const f = (a + random() * 0.57) / n
      const side = a % 2 ? 1 : -1
      const p = curve.getPoint(f)
      const size = (0.081 + 0.149 * random()) * (1 - 0.42 * f)
      if (random() < f * 0.52) continue
      batch.mesh(
        leaf,
        p.x,
        p.y,
        p.z,
        size,
        size,
        size,
        pigments[Math.floor(random() * pigments.length)],
        (random() - 0.5) * 2.49,
        side * (0.22 + random() * 1.13),
        -0.21 - random() * 0.73,
      )
    }
  }
}
