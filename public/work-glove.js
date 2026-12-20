import * as T from './vendor/three.module.min.js'
import { bindRigid } from './skinning.js'

// 巡线员的右手。纸样采用毫米，沿关节中心线放样。最后两列是截面的两个半径。
// 缝边和针脚使用同一张曲面上的坐标，因此换握姿时不会悬在指背上。
const pi = Math.PI,
  V = T.Vector3
const up = new V(0, 1, 0),
  across = new V(0, 0, 1)
function group(parent, name) {
  const g = new T.Group()
  g.name = name
  parent.add(g)
  return g
}
function piece(parent, g, material) {
  const m = new T.Mesh(g, material)
  parent.add(m)
  return m
}
const ridge = (s, w) => Math.exp(-(s * s) / (w * w))
const warp = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.88)
export function tailor(parent, mat, profile, axis, options = {}) {
  const { folds = [], fabric = false, variation = 0, grain = 1, wear = 1 } = options
  const line = new T.CatmullRomCurve3(
    profile.map(([x, y, z]) => new V(x, y, z)),
    false,
    'catmullrom',
    0.43,
  )
  const widths = new T.CatmullRomCurve3(
    profile.map(([, , , a, b]) => new V(a, b, 0)),
    false,
    'catmullrom',
    0.38,
  )
  const length = line.getLength()
  const cross = options.cross ?? (fabric ? 52 : 36),
    steps = options.steps ?? 64
  const frames = []
  for (let j = 0; j <= steps; j++) {
    const u = j / steps,
      center = line.getPoint(u),
      tangent = line.getTangent(u)
    if (options.lock) tangent.copy(options.lock)
    const a = axis.clone().addScaledVector(tangent, -axis.dot(tangent)).normalize()
    const b = tangent.clone().cross(a).normalize()
    const radii = widths.getPoint(u)
    frames.push({ u, center, a, b, radii })
  }
  function ring(j, angle, lift = 0) {
    const { u, center, a, b, radii } = frames[j]
    const twist = u * 8 + variation
    const v = angle + twist * 0.17
    let bulge = 1
    let shade = 1
    // 压缩侧的两道皮褶、走线两侧略翘起的皮边，以及袖口沿经线产生的皱缩。
    for (const at of folds) {
      const x = u - at + 0.014 * Math.sin(v * 2 + at * 8) + 0.008 * Math.sin(v * 5)
      const bend = 0.63 + 0.37 * Math.cos(v + at * 8)
      bulge +=
        0.74 *
        bend *
        (0.065 * ridge(x - 0.035, 0.021) - 0.115 * ridge(x, 0.018) - 0.052 * ridge(x + 0.047, 0.012))
      shade *= 1 - bend * (0.43 * ridge(x, 0.022) + 0.22 * ridge(x + 0.047, 0.014))
    }
    bulge += 0.012 * Math.sin(v * 5 + u * 18) + 0.008 * Math.cos(v * 8 + u * 22)
    if (fabric) bulge += 0.041 * Math.sin(v * 7 + Math.cos(twist)) + 0.03 * Math.sin(v * 12 - twist * 0.43)
    const ca = warp(Math.cos(angle)),
      sa = warp(Math.sin(angle))
    const aa = (Math.max(0.12, radii.x) * bulge + lift) * ca,
      bb = (Math.max(0.12, radii.y) * bulge + lift) * sa
    const p = center.clone().addScaledVector(a, aa).addScaledVector(b, bb)
    const stressed = wear * (0.5 + 0.5 * Math.cos(v * 3 - u * 6)) * (0.5 + 0.5 * Math.sin(u * 18 + variation))
    shade *= 0.78 + 0.19 * Math.cos(v * 2 + u * 3) + stressed * 0.38
    if (!fabric) shade *= 0.61 + 0.39 * T.MathUtils.smoothstep(p.y, -27, 24)
    return { p: p.multiplyScalar(0.001), shade, stressed }
  }
  const vertices = [],
    uv = [],
    colors = [],
    tri = []
  for (let j = 0; j <= steps; j++) {
    const { u } = frames[j]
    for (let k = 0; k <= cross; k++) {
      const q = k / cross,
        theta = q * pi * 2
      const { p, shade, stressed } = ring(j, theta)
      vertices.push(p.x, p.y, p.z)
      if (options.band && Math.abs(p.y - options.band) < 0.024) {
        const border = Math.abs(p.y - options.band) > 0.019
        const tint = border ? options.edgeColor : options.tapeColor
        colors.push(shade * tint.r, shade * tint.g, shade * tint.b)
      } else colors.push(shade * (1 + 0.17 * stressed), shade * (1 + 0.09 * stressed), shade)
      uv.push(
        variation * 0.109 + q * profile[Math.floor(profile.length / 2)][3] * 0.012 * grain,
        0.237 + u * length * 0.00218 * grain,
      )
      if (j < steps && k < cross) {
        const base = j * (cross + 1) + k,
          next = base + cross + 1
        tri.push(base, base + 1, next, base + 1, next + 1, next)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(tri)
  geo.computeVertexNormals()
  const normals = geo.attributes.normal
  for (let j = 0; j <= steps; j++) {
    const l = j * (cross + 1),
      r = l + cross
    const n = new V().fromBufferAttribute(normals, l).add(new V().fromBufferAttribute(normals, r)).normalize()
    for (const id of [l, r]) normals.setXYZ(id, n.x, n.y, n.z)
  }
  piece(parent, geo, mat)
  if (options.borders)
    for (const id of options.borders) {
      const pts = Array.from({ length: cross }, (_, k) => ring(id, (2 * pi * k) / cross, 0.3).p)
      piece(
        parent,
        new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 96, 0.00094, 8, true),
        options.borderMaterial,
      )
    }
  return (angle, begin = 0.03, end = 0.972, lift = 0.28) => {
    const path = []
    for (let j = Math.floor(begin * steps); j <= Math.ceil(end * steps); j++) path.push(ring(j, angle, lift).p)
    return new T.CatmullRomCurve3(path)
  }
}
export function workGlove(hand, tex) {
  const leather = new T.MeshStandardMaterial({
    color: 0x746b5d,
    map: tex.leather_white,
    normalMap: tex['leather_white-n'],
    roughnessMap: tex['leather_white-arm'],
    normalScale: new T.Vector2(1.72, 1.72),
    roughness: 0.87,
    vertexColors: true,
    envMapIntensity: 0.88,
  })
  const cuff = leather.clone()
  cuff.color.setHex(0x403e39)
  cuff.roughness = 0.98
  const cover = new T.MeshStandardMaterial({
    map: tex.denim_fabric_05,
    normalMap: tex['denim_fabric_05-n'],
    normalScale: new T.Vector2(1.58, 1.58),
    roughness: 0.91,
    color: 0xdf9d55,
    vertexColors: true,
  })
  const welting = new T.MeshStandardMaterial({ color: 0x29261f, roughness: 0.75 })
  const linen = new T.MeshStandardMaterial({ color: 0xb4a180, roughness: 0.87 })
  function stitch(parent, line, width = 0.62, thread = true) {
    piece(parent, new T.TubeGeometry(line, 56, width * 0.001, 7), welting)
    if (!thread) return
    const count = Math.floor(line.getLength() / 0.00425)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const n = piece(parent, new T.CapsuleGeometry(0.00031, 0.00225, 2, 6), linen)
      n.position.copy(line.getPointAt(t))
      n.position.y += width * 0.00081
      n.position.x -= width * 0.00035
      n.quaternion.setFromUnitVectors(up, line.getTangentAt(t))
    }
  }
  const palm = group(hand, 'work-glove')
  const broad = tailor(
    palm,
    leather,
    [
      [20, 1, -53, 1, 2],
      [28, 1, -47, 13, 10],
      [36, 3, -32, 27, 24],
      [39, 6, -8, 31, 27],
      [43, 6, 19, 32, 30],
      [54, 4, 39, 29, 32],
      [67, 1, 55, 29, 31],
      [80, -6, 70, 28, 31],
      [91, -12, 83, 25, 27],
    ],
    up,
    { folds: [0.69, 0.78], variation: 3 },
  )
  stitch(palm, broad(-0.92, 0.13, 0.94, 0.2), 0.92)
  // 袖管沿前臂回到身体右侧，避开电池盒后面的锁扣。
  const lock = new V(0.65, -0.38, 0.7).normalize()
  const sleeve = tailor(
    palm,
    cover,
    [
      [90, -12, 81, 27, 28],
      [99, -17, 91, 39, 39],
      [106, -21, 98, 43, 45],
      [115, -26, 108, 52, 51],
      [133, -37, 127, 57, 55],
      [166, -57, 162, 54, 54],
      [220, -88, 220, 61, 63],
      [302, -136, 308, 68, 74],
    ],
    up,
    { fabric: true, folds: [0.37, 0.46, 0.64], variation: 4, grain: 0.86, lock },
  )
  stitch(palm, sleeve(0.46, 0.33, 0.74, 0.58), 1.12)
  const strap = tailor(
    palm,
    cuff,
    [
      [65, 2, 53, 25, 28],
      [67, 1, 55, 36, 38],
      [70, -1, 59, 36, 38],
      [76, -4, 65, 34, 36],
      [89, -11, 79, 37, 39],
      [96, -15, 87, 40, 42],
      [100, -18, 92, 42, 44],
      [102, -19, 94, 37, 39],
    ],
    up,
    { variation: 4, wear: 0.44, lock, borders: [12, 53], borderMaterial: welting },
  )
  stitch(palm, strap(0.81, 0.16, 0.84, 0.45), 0.75)
  stitch(palm, strap(0.95, 0.18, 0.84, 0.3), 0.63)
  const snap = strap(1.44, 0.26, 0.78, 0.42).getPointAt(0.512)
  const brass = new T.MeshStandardMaterial({ color: 0x987044, roughness: 0.41, metalness: 0.64 })
  const axis = new V(-0.62, 0.09, 0.78).normalize()
  for (const [rad, offset, mat] of [
    [0.0078, 0, welting],
    [0.0067, 0.0014, brass],
    [0.0048, 0.0023, cuff],
    [0.0038, 0.003, brass],
  ]) {
    const fastener = piece(palm, new T.CylinderGeometry(rad, rad + 0.00039, 0.0017, 36), mat)
    fastener.quaternion.setFromUnitVectors(up, axis)
    fastener.position.copy(snap).addScaledVector(axis, offset)
  }
  bindRigid(palm)
  const grip = group(hand, 'handle-grip')
  const pinch = group(hand, 'vertical-grip')
  const fingers = []
  for (let k = 0; k < 4; k++) {
    const z = -37 + k * 22.3,
      r = 12.3 - k * 0.57
    const edge = tailor(
      grip,
      leather,
      [
        [40, 6, z, r * 1.04, r],
        [35, -9, z, r * 1.03, r * 1.12],
        [24, -18, z - 1, r, r * 0.91],
        [6, -19, z - 1, r * 0.96, r * 0.84],
        [-12, -16, z, r * 0.94, r * 0.85],
        [-20, -6, z + 1, r * 0.92, r * 0.91],
        [-20, 5 - k * 0.91, z + 2, r * 0.86, r * 0.93],
        [-18, 11 - k, z + 2, r * 0.61, r * 0.62],
        [-15, 14 - k, z + 2, 0.25, 0.3],
      ],
      across,
      { folds: [0.35, 0.61, 0.735], variation: k + 0.2 },
    )
    stitch(grip, edge(k === 3 ? 0.34 : 2.84, 0.19, 0.91), 0.53, k === 3)
    const finger = group(pinch, 'flex-' + k)
    finger.position.set(0.034, 0.026 - k * 0.0225, -0.019)
    fingers.push(finger)
    const len = 1 - 0.12 * Math.max(0, k - 1)
    const seam = tailor(
      finger,
      leather,
      [
        [4, 0, 23, 0.22, 0.2],
        [2, 0, 14, r * 1.1, r * 1.15],
        [0, 0, -5, r * 1.06, r],
        [-12, 0, -22, r, r],
        [-29 * len, 0, -32, r, r * 0.92],
        [-54 * len, -1, -33, r * 0.94, r * 0.88],
        [-70 * len, -2, -25, r * 0.87, r * 0.89],
        [-78 * len, -3, -10, r * 0.81, r * 0.85],
        [-79 * len, -3, 2, r * 0.59, r * 0.64],
        [-78 * len, -3, 6, 0.22, 0.3],
      ],
      up,
      { variation: k + 0.6, folds: [0.24, 0.53, 0.74] },
    )
    stitch(finger, seam(0.87, 0.18, 0.9), 0.58, k === 0)
  }
  const thumb = group(grip, 'switch-thumb')
  thumb.position.set(0.039, 0.021, 0.036)
  const upper = tailor(
    thumb,
    leather,
    [
      [13, -16, -2, 14, 12],
      [2, -7, 1, 21, 22],
      [-12, 1, 1, 21, 21],
      [-27, 6, -6, 16, 17],
      [-42, 4, -17, 14, 14],
      [-54, 0, -31, 13, 13],
      [-61, -3, -43, 12, 13],
      [-62, -6, -51, 10, 10],
      [-61, -8, -55, 6, 7],
      [-60, -9, -57, 0.22, 0.3],
    ],
    up,
    { variation: 6, folds: [0.295, 0.41, 0.566, 0.65] },
  )
  stitch(thumb, upper(-0.7, 0.12, 0.936, 0.06), 0.83)
  stitch(thumb, upper(-1.01, 0.17, 0.91, 0.07), 0.47, false)
  const pressure = tailor(
    pinch,
    leather,
    [
      [51, 1, 19, 17, 16],
      [40, 11, 22, 24, 25],
      [23, 22, 28, 22, 21],
      [4, 32, 30, 17, 17],
      [-14, 36, 30, 16, 15],
      [-30, 36, 26, 14, 15],
      [-41, 32, 22, 13, 13],
      [-47, 28, 19, 10, 9],
      [-50, 27, 18, 0.24, 0.2],
    ],
    up,
    { folds: [0.37, 0.48, 0.646], variation: 1 },
  )
  stitch(pinch, pressure(-0.64, 0.24, 0.94), 0.85)
  stitch(pinch, pressure(-1.01, 0.27, 0.88), 0.54, false)
  bindRigid(grip)
  bindRigid(pinch)
  return (kind, reach, wink, drink) => {
    const lamp = kind === 'lamp'
    grip.visible = lamp
    pinch.visible = !lamp
    thumb.rotation.y = -0.21 * wink
    thumb.rotation.x = -0.113 * wink
    palm.rotation.x = lamp ? 0 : 0.28
    palm.rotation.z = lamp ? 0 : -0.24
    pinch.position.z =
      kind === 'flare'
        ? -0.008
        : kind === 'water'
          ? 0.013
          : kind === 'clicker'
            ? 0.013
            : kind === 'bar'
              ? 0.006
              : 0
    for (const [i, f] of fingers.entries()) {
      const bottle = kind === 'water',
        bird = kind === 'clicker',
        pack = kind === 'bar'
      const spread =
        (bottle ? 1.33 : bird ? 1.43 : pack ? 1.18 : 1) + (i > 1 && kind !== 'flare' ? 0.065 * (i - 1) : 0)
      f.scale.set(spread, 1, bottle ? 1.52 : bird ? 1.51 : pack ? 1.22 : 1.03)
      f.position.z = bottle ? -0.028 : bird ? -0.04 : pack ? -0.025 : -0.019
      f.rotation.y =
        (bottle ? 0.165 : kind === 'flare' ? 0.185 : bird ? 0.13 : pack ? 0.156 : 0.11) +
        reach * (i === 0 ? -0.66 : -0.24) * (kind ? 0.04 : 1) -
        drink * 0.022
    }
  }
}
