import * as T from './vendor/three.module.min.js'
import { mergeGeometries } from './vendor/BufferGeometryUtils.js'

// 所有座位共用颅骨与上衣网格。剖面朝向舞台（-Z），按米制尺寸构造。
// 法线在环接缝处共用，纹理坐标单独展开。
function revolve(rows, cols, point) {
  const vertices = [],
    colors = [],
    uv = [],
    faces = []
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k <= cols; k++) {
      const u = k / cols,
        v = j / rows,
        a = (u - 0.5) * Math.PI * 2
      const [x, y, z, tint = 1] = point(a, v, j)
      vertices.push(x, y, z)
      uv.push(u, v)
      colors.push(tint, tint, tint)
      const n = j * (cols + 1) + k
      if (k < cols && j < rows) faces.push(n, n + cols + 1, n + 1, n + 1, n + cols + 1, n + cols + 2)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  const ns = g.attributes.normal
  const n = new T.Vector3(),
    m = new T.Vector3()
  for (let j = 0; j <= rows; j++) {
    const start = j * (cols + 1)
    n.fromBufferAttribute(ns, start)
      .add(m.fromBufferAttribute(ns, start + cols))
      .normalize()
    for (const i of [start, start + cols]) ns.setXYZ(i, n.x, n.y, n.z)
  }
  return g
}
const bell = (v, w) => Math.exp(-((v / w) ** 2))
const clamp = (x) => Math.max(0, Math.min(1, x))

export function head() {
  const widths = [
    0.002, 0.033, 0.05, 0.063, 0.069, 0.073, 0.078, 0.081, 0.081, 0.079, 0.078, 0.079, 0.08, 0.079, 0.076,
    0.071, 0.059, 0.041, 0.001,
  ]
  // 眼、唇附近保留半环采样。下颌向后收窄，避免口鼻和颏尖一起向前挤。
  const g = revolve(2 * (widths.length - 1), 40, (a, v, j) => {
    const f = Math.cos(a),
      x = (widths[j >> 1] + widths[(j + 1) >> 1]) * 0.5 * Math.sin(a)
    const y = (v - 0.5) * 0.239
    const chin = clamp((0.29 - v) * 3.91)
    const length = 0.097 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2))
    let z = -length * f + 0.016 - 0.057 * chin
    const eye = bell(Math.abs(x) - 0.033, 0.019) * bell(v - 0.467, 0.033)
    const brow = bell(Math.abs(x) - 0.032, 0.028) * bell(v - 0.537, 0.052)
    const cheek = bell(Math.abs(x) - 0.041, 0.025) * bell(v - 0.356, 0.078)
    const mouth = bell(x, 0.024) * bell(v - 0.213, 0.017)
    const nose = bell(x, 0.012) * (bell(v - 0.343, 0.08) + 0.48 * bell(v - 0.437, 0.12))
    const front = clamp(f * 3)
    z +=
      front *
      (0.012 * eye -
        0.009 * brow -
        0.006 * cheek -
        0.021 * nose -
        0.004 * bell(x, 0.035) -
        0.004 * bell(x, 0.022) * bell(v - 0.21, 0.061) +
        0.003 * mouth)
    const value =
      1 - front * (0.95 * eye + 0.72 * mouth + 0.21 * bell(v - 0.293, 0.032) * bell(x, 0.016)) - 0.23 * chin
    return [x, y, z, value]
  })
  const pieces = [g]
  for (const side of [-1, 1]) {
    const ear = new T.SphereGeometry(1, 8, 7)
    ear.scale(0.013, 0.029, 0.018)
    ear.rotateZ(side * 0.23)
    ear.translate(0.078 * side, -0.02, 0.008)
    const count = ear.attributes.position.count
    ear.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(count * 3).fill(0.716), 3))
    pieces.push(ear)
  }
  return mergeGeometries(pieces)
}

export function hair(style) {
  return revolve(13, 38, (a, v) => {
    const f = Math.cos(a),
      temple = Math.abs(Math.sin(a))
    const part = Math.sin(a * 7 + style + 0.74 * Math.cos(a))
    const fringe = 0.045 * Math.sin(4 * a + style) + 0.026 * part
    const brow = clamp((f + 0.018) * 2.8)
    // 三种后颈长度与偏分方向。耳前有鬓角，鬓角下的耳廓不连到下巴。
    const bottom =
      (0.35 + 0.12 * f) * (1 - brow) +
      (0.704 + fringe) * brow -
      (style === 1 ? 0.333 : style === 2 ? 0.12 : 0) * (1 - brow)
    const t = bottom + (1 - bottom) * v
    const roll = Math.sqrt(Math.max(0.0001, 1 - Math.max(0, t * 2 - 1) ** 2))
    const strand = Math.cos(a * 15 + 3.11 * Math.sin(t * 3 + style) + 0.76 * part)
    const volume = roll * (0.087 + style * 0.003 + 0.003 * strand + 0.002 * part)
    const nape = clamp((0.42 - t) * 3.2)
    const x = volume * Math.sin(a) + 0.009 * v * (style - 1)
    const z = -f * volume * 1.245 + 0.017 + nape * 0.041 + temple * 0.008 * nape
    const y = (t - 0.5) * 0.264 + 0.009 * v * style
    return [x, y, z, 0.87 + 0.149 * strand - 0.21 * (1 - v)]
  })
}

export function jacket() {
  const w = [0.145, 0.179, 0.188, 0.175, 0.183, 0.204, 0.224, 0.236, 0.231, 0.193, 0.099, 0.062]
  const depth = [0.127, 0.146, 0.152, 0.135, 0.129, 0.143, 0.145, 0.132, 0.113, 0.087, 0.074, 0.066]
  return revolve(11, 24, (a, v, j) => {
    const fold = 0.005 * Math.sin(9 * a + 3 * v) + 0.003 * Math.cos(14 * a - 4 * v)
    return [
      Math.sin(a) * (w[j] + fold),
      0.532 + 0.661 * v,
      -Math.cos(a) * (depth[j] + fold) + 0.018 - 0.047 * v * v,
      0.81 + 0.178 * v + 0.083 * Math.sin(7 * a + v),
    ]
  })
}
export function palm(side) {
  const parts = []
  function shape(x, y, z, w, h, d, r) {
    const q = new T.SphereGeometry(1, 8, 6)
    q.scale(w, h, d)
    q.rotateX(r)
    q.translate(x, y, z)
    parts.push(q)
  }
  shape(0, 0.014, 0, 0.019, 0.056, 0.044, 0)
  for (let i = 0; i < 4; i++) {
    const len = [0.034, 0.045, 0.046, 0.041][i]
    shape(-side * 0.005, 0.05 + len, (i - 1.5) * 0.018, 0.0095, len, 0.01, 0.06 * (i - 2))
  }
  shape(-side * 0.009, 0.043, 0.041, 0.013, 0.037, 0.013, 0.41)
  return mergeGeometries(parts)
}

export function patrons(world, group, part, patron, choose, outfits, complexion, origin) {
  const { tex } = world
  const skin = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.717,
    normalMap: tex['leather_white-n'],
    normalScale: new T.Vector2(0.115, 0.115),
  })
  const suit = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.837,
    normalMap: tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(0.28, 0.28),
  })
  const strand = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.573,
    normalMap: tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(0.146, 0.194),
    side: T.DoubleSide,
  })
  const place = (s, set, c) => {
    const lift = s.seed * 0.056
    const a = Math.atan2(s.x - origin, s.z - 9) * 0.73 + s.tilt * 1.65
    set(
      s.x + s.tilt * 0.61,
      1.313 + lift,
      s.z - 0.068,
      0.96 + s.tilt * 1.42,
      0.964 + 0.089 * s.seed,
      1 + s.tilt,
      c,
      0.119 + s.tilt,
      a,
      s.tilt * 1.96,
    )
  }
  part(group, jacket(), suit, (s, set) =>
    patron(s, () =>
      set(s.x, 0, s.z, 0.97 + s.tilt, 0.974 + 0.047 * s.seed, 1, choose(outfits, s.seed), 0, s.tilt),
    ),
  )
  const neck = new T.CylinderGeometry(0.062, 0.078, 0.179, 12)
  // 立领前沿向下翻折，后领沿颈部抬高。两片领尖在喉结下分开。
  const collar = revolve(5, 40, (a, v) => {
    const tip = bell(Math.abs(a) - 0.49, 0.27)
    const split = bell(a, 0.27)
    const r = 0.071 + (1 - v) * (0.024 + tip * 0.026) + split * 0.021
    return [
      Math.sin(a) * r,
      0.059 * v - tip * 0.045 * (1 - v) - split * 0.032,
      -Math.cos(a) * r * 1.05,
      0.65 + 0.35 * v,
    ]
  })
  const cloth = new T.MeshStandardMaterial({ roughness: 0.815, vertexColors: true, side: T.DoubleSide })
  const matte = new T.MeshStandardMaterial({ roughness: 0.792 })
  part(group, neck, matte, (s, set) =>
    patron(s, () =>
      set(
        s.x + s.tilt * 0.4,
        1.177 + s.seed * 0.039,
        s.z - 0.02,
        1,
        1,
        1,
        choose(complexion, s.seed),
        -0.231,
        0,
        s.tilt,
      ),
    ),
  )
  part(group, collar, cloth, (s, set) =>
    patron(s, () =>
      set(
        s.x,
        1.118 + s.seed * 0.049,
        s.z - 0.032,
        1,
        1,
        1,
        s.seed < 0.22 ? 0x5a5346 : 0x241f1b,
        -0.113,
        s.tilt,
        s.tilt,
      ),
    ),
  )
  part(group, head(), skin, (s, set) => patron(s, () => place(s, set, choose(complexion, s.seed))))
  for (let k = 0; k < 3; k++) {
    const g = hair(k)
    part(group, g, strand, (s, set) =>
      patron(s, () => {
        if ((s.k + 3 * s.r + Math.floor(s.seed * 12)) % 3 === k)
          place(s, set, choose([0x171411, 0x251d19, 0x171416, 0x4d433b, 0x251e1b], s.seed))
      }),
    )
  }
}
