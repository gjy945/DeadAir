import * as T from './vendor/three.module.min.js'
import { bindRigid } from './skinning.js'

const { sin, cos, PI, sqrt } = Math
const clamp = (x) => Math.min(1, Math.max(0, x))
const group = (parent, x = 0, y = 0, z = 0) => {
  const n = new T.Group()
  parent.add(n)
  n.position.set(x, y, z)
  return n
}
const mesh = (parent, geo, m, x = 0, y = 0, z = 0) => {
  const n = new T.Mesh(geo, m)
  parent.add(n)
  n.position.set(x, y, z)
  return n
}
const oval = (parent, m, x, y, z, a, b, c, n = 18) => {
  const r = mesh(parent, new T.SphereGeometry(1, n, Math.ceil(n * 0.68)), m, x, y, z)
  r.scale.set(a, b, c)
  return r
}
// 沿三维曲线放样。各截面独立定半径，接头、指尖、牙根的粗细不同。
function cord(parent, m, pts, r, segments = 8, steps = pts.length * 3) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)))
  const g = new T.TubeGeometry(curve, steps, 1, segments, false)
  const pos = g.attributes.position,
    center = new T.Vector3(),
    point = new T.Vector3()
  for (let j = 0; j <= steps; j++) {
    const u = j / steps,
      x = u * (r.length - 1),
      i = Math.min(r.length - 2, Math.floor(x))
    const radius = r[i] + (r[i + 1] - r[i]) * (x - i)
    curve.getPointAt(u, center)
    for (let k = 0; k <= segments; k++) {
      const id = j * (segments + 1) + k
      point.fromBufferAttribute(pos, id).sub(center).multiplyScalar(radius).add(center)
      pos.setXYZ(id, point.x, point.y, point.z)
    }
  }
  g.computeVertexNormals()
  return mesh(parent, g, m)
}
function materials(tex) {
  const surface = (color, roughness, key, strength = 0.36) =>
    new T.MeshStandardMaterial({
      color,
      roughness,
      side: T.DoubleSide,
      ...(key
        ? {
            map: tex[key],
            normalMap: tex[key + '-n'],
            roughnessMap: tex[key + '-arm'],
            normalScale: new T.Vector2(strength, strength),
          }
        : {}),
    })
  return {
    skin: surface(0xba937a, 0.6, 'leather_white'),
    ashen: surface(0x8d7771, 0.53, 'leather_white'),
    vein: surface(0x704542, 0.51, 'brown_leather'),
    hair: surface(0x1c1715, 0.48, 'brown_leather'),
    gum: surface(0x712825, 0.29, 'leather_white'),
    tongue: surface(0x9d5045, 0.27, 'brown_leather'),
    pit: surface(0x0e0706, 0.87),
    eye: surface(0x1e1412, 0.12),
    bone: surface(0xead7af, 0.41, 'leather_white'),
    claw: surface(0x39231e, 0.32, 'rust_coarse_01'),
    fur: surface(0xc79d6c, 0.83, 'denim_fabric_05', 0.81),
  }
}
function digits(n, m, s, claws = false) {
  const palm = group(n)
  oval(palm, m.skin, 0, 0, 0.048, 0.065, 0.032, 0.092)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.026,
      side = x / 0.052
    const tip = 0.21 - 0.043 * side * side + (claws ? 0.029 : 0)
    const path = [
      [x * 0.86, 0, 0.073],
      [x * 1.3, 0.005, 0.126],
      [x * 1.59, -0.011, tip],
      [x * 1.54, -0.035, tip + 0.019],
    ]
    if (i === (s < 0 ? 0 : 4)) {
      path[1][0] *= 1.4
      path[2][0] *= 1.38
      path[2][2] -= 0.057
      path[3][0] *= 1.5
      path[3][2] -= 0.068
    }
    cord(palm, m.skin, path, [0.017, 0.014, 0.011, 0.006], 7, 10)
    const [a, b, c] = path[3]
    cord(
      palm,
      claws ? m.claw : m.bone,
      [
        [a, b + 0.012, c - 0.012],
        [a, b + 0.009, c + 0.008],
        [a, b - (claws ? 0.032 : 0.007), c + (claws ? 0.037 : 0.012)],
      ],
      [0.009, 0.007, 0.0003],
      6,
      6,
    )
  }
  return palm
}
function mouth(node, m, rx, ry, z) {
  oval(node, m.pit, 0, 0, z, rx, ry, 0.048, 32)
  for (let k = 0; k < 2; k++) {
    const rim = []
    for (let j = 0; j <= 20; j++) {
      const a = (PI * j) / 20,
        x = cos(a) * rx,
        y = (k ? -1 : 1) * sin(a) * ry
      rim.push([x, y, z + 0.022])
      if (j === 0 || j === 20) continue
      const h = 0.22 + 0.18 * (0.5 + 0.5 * sin(j * 75 + k * 4))
      cord(
        node,
        m.bone,
        [
          [x * 0.96, y * 0.96, z + 0.032],
          [x * 0.91, y * 0.9, z + 0.054],
          [x * (1 - h), y * (1 - h), z + 0.063 + 0.009 * sin(j)],
        ],
        [0.011, 0.008, 0.0005],
        8,
        7,
      )
    }
    cord(node, m.gum, rim, [0.012, 0.019, 0.013], 10, 35)
  }
}
function hound(root, m) {
  const body = group(root, 0, 0.72, 0)
  const back = group(body, 0, 0, -0.17)
  oval(back, m.ashen, 0, -0.012, -0.175, 0.175, 0.156, 0.255, 28)
  oval(body, m.skin, 0, 0.046, 0.134, 0.207, 0.235, 0.384, 32).rotation.x = -0.16
  for (const k of [-1, 1]) {
    for (let j = 0; j < 8; j++) {
      const z = 0.29 - j * 0.063,
        sz = 0.152 + 0.04 * cos(j * 0.45)
      cord(
        body,
        m.skin,
        [
          [0, 0.26 - j * 0.011, z],
          [k * sz, 0.17, z - 0.05],
          [k * (sz + 0.02), 0.025, z - 0.055],
          [k * 0.082, -0.142, z + 0.031],
        ],
        [0.018, 0.039, 0.028, 0.006],
        10,
      )
    }
    oval(body, m.ashen, k * 0.154, 0.139, 0.245, 0.095, 0.16, 0.139).rotation.z = -k * 0.36
  }
  for (let j = 0; j < 13; j++) oval(body, m.ashen, 0, 0.27 - j * 0.009, 0.31 - j * 0.058, 0.037, 0.032, 0.047)
  const head = group(body, 0, 0.096, 0.421)
  oval(head, m.ashen, 0, 0.045, 0.071, 0.154, 0.184, 0.168, 32)
  for (const s of [-1, 1]) {
    oval(head, m.pit, s * 0.062, 0.077, 0.204, 0.044, 0.033, 0.025)
    oval(head, m.eye, s * 0.061, 0.075, 0.222, 0.021, 0.018, 0.019)
    oval(head, m.bone, s * 0.061, 0.076, 0.241, 0.005, 0.004, 0.002)
    oval(head, m.skin, s * 0.093, 0.014, 0.188, 0.045, 0.046, 0.051)
  }
  const jaw = group(head, 0, -0.027, 0.108)
  oval(head, m.pit, 0, -0.064, 0.184, 0.096, 0.103, 0.038)
  for (const upper of [true, false]) {
    const arch = upper ? head : jaw
    const y = upper ? 0.011 : -0.031,
      z = upper ? 0.132 : 0.018
    const row = []
    for (let i = 0; i <= 22; i++) {
      const u = (i - 11) / 11
      const a = u * 0.5 * PI
      const offset = z + 0.128 * cos(a)
      const dx = 0.106 * sin(a)
      const length = (i === 5 || i === 17 ? 0.079 : 0.032 + 0.013 * sin(i * 4.77) ** 2) * (upper ? 1 : -0.81)
      row.push([dx, y, offset])
      cord(
        arch,
        m.bone,
        [
          [dx, y, offset],
          [dx * 0.99, y - length * 0.34, offset + 0.003],
          [dx * 0.906, y - length, offset - 0.009],
        ],
        [0.0097, 0.008, 0.0003],
        8,
        6,
      )
    }
    cord(arch, m.gum, row, [0.014, 0.022, 0.013], 9, 34)
    if (!upper) {
      cord(
        jaw,
        m.skin,
        row.map(([x, y, z]) => [x, y - 0.018, z - 0.007]),
        [0.022, 0.032, 0.021],
        9,
        32,
      )
      oval(jaw, m.tongue, 0, -0.035, 0.088, 0.062, 0.019, 0.052)
    }
  }
  for (const s of [-1, 1]) {
    cord(
      head,
      m.skin,
      [
        [s * 0.108, 0.015, 0.151],
        [s * 0.094, 0.039, 0.206],
        [s * 0.054, 0.041, 0.231],
        [0, 0.032, 0.242],
      ],
      [0.035, 0.031, 0.019, 0.014],
      12,
    )
    cord(
      head,
      m.gum,
      [
        [s * 0.099, 0.017, 0.147],
        [s * 0.09, -0.058, 0.162],
        [s * 0.084, -0.108, 0.154],
      ],
      [0.014, 0.009, 0.012],
    )
  }
  const locks = []
  for (let j = 0; j < 15; j++) {
    const a = (j / 14 - 0.5) * 4.97
    const lock = group(head, 0.12 * sin(a), 0.159, 0.073 + 0.114 * cos(a))
    locks.push(lock)
    for (let i = 0; i < 9; i++) {
      const u = a + 0.025 * (i - 4),
        h = 0.34 + 0.24 * (0.5 + 0.5 * sin(53 * j + i * 20))
      const x = sin(u),
        z = cos(u)
      const span = Math.abs(u) < 0.42 ? 0.11 + (0.08 * (i % 3)) / 2 : h
      cord(
        lock,
        i % 4 ? m.hair : m.claw,
        [
          [0, 0.014, 0],
          [0.039 * x, 0.033, 0.076 * z],
          [0.061 * x, -0.071, 0.097 * z],
          [0.063 * x + 0.017 * sin(i), -0.67 * span, 0.126 * z],
          [0.078 * x + 0.033 * cos(i * 3), -span, 0.111 * z - 0.024],
        ],
        [0.009, 0.013, 0.009, 0.006, 0.00042],
        5,
        12,
      )
    }
  }
  const limbs = []
  for (const s of [-1, 1])
    for (const fore of [true, false]) {
      const upper = group(root, s * (fore ? 0.186 : 0.149), 0, fore ? 0.237 : -0.343)
      const lower = group(upper, 0, -0.453, 0)
      cord(
        upper,
        m.ashen,
        [
          [0, 0.05, 0],
          [s * 0.041, -0.113, 0.015],
          [s * 0.023, -0.26, -0.021],
          [0, -0.452, 0],
        ],
        [0.083, 0.092, 0.061, 0.039],
        12,
      )
      oval(lower, m.skin, 0, 0, 0, 0.053, 0.052, 0.052)
      cord(
        lower,
        m.skin,
        [
          [0, 0, 0],
          [s * 0.024, -0.12, 0.026],
          [s * 0.008, -0.31, 0.008],
          [0, -0.442, 0],
        ],
        [0.047, 0.059, 0.032, 0.023],
        12,
      )
      cord(
        lower,
        m.vein,
        [
          [s * 0.044, -0.021, 0],
          [s * 0.077, -0.121, 0.038],
          [s * 0.034, -0.29, 0.012],
          [s * 0.022, -0.408, 0.009],
        ],
        [0.004, 0.005, 0.001],
      )
      const wrist = group(lower, 0, -0.442, 0)
      digits(wrist, m, s, true)
      limbs.push({ s, fore, upper, lower, wrist })
    }
  return {
    head,
    front: 0.26,
    update(p, t, dt, a, run) {
      const flinch = p.intent === 'flinch',
        howl = p.intent === 'howl' || (p.mode === 'hunt' && t - p.cryAt < 0.48)
      const spring = p.impact ? 0.37 : 0
      body.position.y = 0.749 + 0.057 * run * sin(a * 2) + spring
      body.rotation.z = run * 0.044 * cos(a)
      head.rotation.x = (howl ? -0.51 : flinch ? 0.44 : -0.17) + 0.078 * cos(2 * a) + 0.044 * sin(t * 2.8)
      head.rotation.z = 0.078 * sin(t * 2.4) + (flinch ? -0.25 : 0)
      jaw.rotation.x = howl
        ? 0.94
        : p.impact
          ? 0.54 + 0.41 * sin(t * 23)
          : 0.17 + 0.33 * run + 0.142 * sin(t * 5)
      locks.forEach((l, i) => {
        l.rotation.x = 0.064 * sin(t * 2 + i) + run * (0.31 + 0.17 * cos(2 * a - i * 0.17))
        l.rotation.z = 0.076 * sin(a + i * 0.21)
      })
      for (const { s, fore, upper, lower, wrist } of limbs) {
        const f = a + (fore ? 0 : PI) + (s < 0 ? PI : 0) + (fore ? 0 : 0.49)
        const swing = run * Math.max(0, sin(f)),
          dz = 0.244 * run * cos(f) + (fore ? 0.095 : -0.062)
        upper.position.y = body.position.y + (fore ? 0.05 : -0.048)
        const dy = upper.position.y - 0.068 - 0.164 * swing
        const b =
          Math.acos(
            Math.max(-1, Math.min(1, (dy * dy + dz * dz - 0.453 ** 2 - 0.442 ** 2) / (2 * 0.453 * 0.442))),
          ) * (fore ? -1 : 1)
        upper.rotation.x = -Math.atan2(dz, dy) - Math.atan2(0.442 * sin(b), 0.453 + 0.442 * cos(b))
        upper.rotation.z = s * (0.091 + 0.094 * swing)
        lower.rotation.x = b
        wrist.rotation.x = -upper.rotation.x - b + 0.36 * swing
        wrist.rotation.y = 0.21 * s
      }
    },
  }
}

function clump(root, m) {
  const center = group(root, 0, 0.87, 0),
    head = group(center, 0, 0.065, 0.293)
  oval(center, m.vein, 0, 0, 0, 0.417, 0.426, 0.41, 30)
  mouth(head, m, 0.164, 0.153, 0.093)
  const limbs = []
  for (let j = 0; j < 18; j++) {
    const s = j % 2 ? 1 : -1
    const a = ((j % 9) * 2 * PI) / 9 + 0.12
    const pivot = group(center, 0.222 * cos(a), 0.227 * sin(a), j < 9 ? 0.138 : -0.16)
    pivot.rotation.z = a
    const elbow = group(pivot, 0.394, 0, 0)
    const wrist = group(elbow, 0.351, 0, 0)
    const skin = j % 3 ? m.skin : m.ashen
    cord(
      pivot,
      skin,
      [
        [-0.071, 0, 0],
        [0.084, 0.038, 0],
        [0.233, -0.007, 0.016],
        [0.39, 0, 0],
      ],
      [0.102, 0.122, 0.086, 0.055],
      12,
    )
    oval(elbow, skin, 0, 0, 0, 0.065, 0.069, 0.072)
    cord(
      elbow,
      skin,
      [
        [0, 0, 0],
        [0.104, 0.023, 0.008],
        [0.219, 0.041, -0.017],
        [0.35, 0, 0],
      ],
      [0.058, 0.077, 0.051, 0.032],
      12,
    )
    for (let h = 0; h < 2; h++)
      cord(
        elbow,
        m.vein,
        [
          [0.039, 0.055, 0.03 * h],
          [0.102, 0.093, 0.012 * h],
          [0.183, 0.088, 0.022],
          [0.281, 0.035, 0.018],
        ],
        [0.002, 0.004, 0.0025, 0.001],
        5,
      )
    digits(wrist, m, s)
    limbs.push({ a, pivot, elbow, wrist, s, j })
  }
  const grab = group(center, -0.167, 0.09, 0.26)
  const fore = group(grab, 0, 0, 0.94)
  cord(
    grab,
    m.ashen,
    [
      [0, 0, 0],
      [-0.041, 0.014, 0.28],
      [0.03, 0.02, 0.67],
      [0, 0, 0.94],
    ],
    [0.12, 0.11, 0.063, 0.069],
    14,
  )
  cord(
    fore,
    m.skin,
    [
      [0, 0, 0],
      [0.031, 0.04, 0.237],
      [0, 0.014, 0.59],
      [0, 0, 0.868],
    ],
    [0.069, 0.104, 0.061, 0.047],
    14,
  )
  const palm = group(fore, 0, 0, 0.865)
  digits(palm, m, 1).scale.setScalar(1.45)
  return {
    head,
    front: 0.16,
    update(p, t, dt, a, run) {
      const reach = p.impact ? 0 : clamp(p.reach || 0)
      center.rotation.z = 0.24 * run * sin(a) + 0.06 * sin(t * 1.53)
      center.position.y = 0.893 + 0.073 * run * Math.abs(sin(a)) + 0.016 * cos(t * 3.1)
      for (const { a: ang, pivot, elbow, wrist, s, j } of limbs) {
        const f = a * 1.7 + ang + j * 1.36
        pivot.rotation.z = ang + 0.26 * run * sin(f) + 0.11 * cos(t * 2.62 + j)
        pivot.rotation.y = (j < 9 ? -1 : 1) * (0.35 + 0.53 * sin(ang * 4 + t * 1.4)) - 0.2 * run
        elbow.rotation.z = s * (1.39 + 0.62 * cos(f) * run + 0.46 * sin(t * 2 + j))
        elbow.rotation.y = 0.48 * cos(t * 2.1 + j) + 0.51 * s * run * sin(f)
        wrist.rotation.y = 1.28 + 0.54 * sin(t * 4.63 + j)
        wrist.rotation.x = 0.65 * cos(f - t)
      }
      grab.rotation.y = -1.41 * (1 - reach) + 0.063
      grab.rotation.x = -0.79 + 0.54 * reach - 0.07 * cos(t * 4)
      fore.rotation.y = 2.62 * (1 - reach)
      fore.rotation.x = 0.13 * (1 - reach)
      palm.rotation.x = 0.83 * (1 - reach) + 0.16 * sin(4 * t)
    },
  }
}

function smiler(root, m) {
  const head = group(root, 0, 1.68, 0),
    jaw = group(head, 0, -0.18, 0)
  const ivory = m.bone.clone()
  ivory.emissive.setHex(0xffedcb)
  const pearl = new T.MeshStandardMaterial({ color: 0xfaf4e1, roughness: 0.18, emissive: 0xe4f4e6 })
  for (const side of [-1, 1]) {
    const eye = group(head, side * 0.125, 0.097, 0)
    eye.rotation.z = side * 0.24
    oval(eye, pearl, 0, 0, 0, 0.036, 0.052, 0.022, 28)
    oval(eye, m.eye, -side * 0.004, 0.004, 0.021, 0.009, 0.024, 0.007)
    oval(eye, pearl, -0.009, 0.019, 0.035, 0.004, 0.007, 0.004, 10)
  }
  for (let j = -19; j <= 19; j++) {
    const u = j / 20,
      x = u * 0.358,
      y = 0.23 * u * u + 0.009 * sin(j * 3),
      z = -u * u * 0.188
    const len = 0.063 * (1 - u * u * 0.7) + 0.017 * Math.abs(sin(j * 2))
    for (const side of [-1, 1]) {
      const tooth = group(side === 1 ? head : jaw, x, side === 1 ? y - 0.085 : y - 0.054, z)
      tooth.rotation.z = 0.77 * u
      tooth.rotation.y = u * 0.68
      cord(
        tooth,
        ivory,
        [
          [0, 0, 0],
          [0, -side * len * 0.45, 0.007],
          [0.003 * sin(j), -side * len, 0.002],
        ],
        [0.011, 0.009, 0.00035],
        9,
        7,
      )
    }
  }
  return {
    head,
    front: 0.04,
    update(p, t, dt, a, run) {
      const bite = p.intent === 'chase' || p.impact
      head.position.y = 1.62 + 0.11 * sin(1.7 * t) + 0.043 * run * cos(a)
      head.rotation.z = 0.17 * sin(t * 0.78) + 0.09 * run * sin(1.83 * a)
      jaw.position.y = -0.171 - (bite ? 0.079 + 0.064 * cos(t * 14) : 0.01 * cos(3 * t))
      ivory.emissiveIntensity = bite ? 0.61 : 0.26
      pearl.emissiveIntensity = bite ? 0.72 : 0.39
    },
  }
}
// 前翅和后翅独立放样，纹理跟随翅脉方向，边缘含眼斑、缺刻和鳞粉。
function wing(parent, m, back, detail) {
  const g = new T.BufferGeometry(),
    v = [],
    uv = [],
    rgb = [],
    faces = []
  const cols = detail ? 46 : 14,
    rows = detail ? 54 : 18
  const at = (r, q) => {
    const scallop = 1 - 0.018 * Math.pow(sin(q * 21), 4) * r ** 4
    const x = (back ? 0.145 : 0.215) * r * (1 - 0.24 * q * q) * scallop
    const y = (back ? -0.024 : 0.008) + 0.016 * r * sin(q * PI) + 0.004 * sin(q * 27) * r
    const z =
      (back ? -0.037 : 0.021) + r * ((back ? 0.046 : 0.109) - (back ? 0.143 : 0.159) * q) - 0.031 * q * r ** 3
    return [x, y, z]
  }
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const r = i / rows,
        q = j / cols
      v.push(...at(r, q))
      uv.push(r, q)
      const d = Math.hypot((r - 0.72) * 0.86, (q - 0.37) * 0.73)
      const band = r + 0.034 * sin(q * 16) + 0.069 * cos(q * 4)
      let pigment =
        0.35 + 0.17 * sin(31 * band) + 0.08 * sin(64 * band) + 0.14 * cos(37 * q) + 0.07 * sin(84 * i + 2 * j)
      if (r > 0.89) pigment *= 0.44
      if (d < 0.111) pigment = d > 0.091 ? 0.86 : d > 0.054 ? 0.17 : d > 0.032 ? 0.77 : 0.062
      const c = new T.Color(back ? 0x995030 : 0xe3c990).multiplyScalar(Math.max(0.034, pigment))
      rgb.push(c.r, c.g, c.b)
      const k = i * (cols + 1) + j
      if (i && j) faces.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1)
    }
  for (const [key, a, n] of [
    ['position', v, 3],
    ['uv', uv, 2],
    ['color', rgb, 3],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(a, n))
  g.setIndex(faces)
  g.computeVertexNormals()
  const scales = m.fur.clone()
  scales.vertexColors = true
  scales.color.setHex(0xffffff)
  mesh(parent, g, scales)
  if (detail)
    for (let j = 0; j < 10; j++) {
      const path = Array.from({ length: 6 }, (_, k) => at(k / 5, j / 9))
      cord(parent, m.hair, path, [0.0013, 0.00081, 0.00018], 4, 7)
    }
}
function moths(root, m) {
  const head = group(root, 0, 1.54, 0),
    flock = []
  for (let i = 0; i < 17; i++) {
    const close = i < 4
    const thorax = group(head),
      wings = []
    oval(thorax, m.fur, 0, 0, 0, 0.014, 0.012, 0.024, close ? 18 : 9)
    oval(thorax, m.hair, 0, 0, 0.024, 0.012, 0.011, 0.011, 12)
    for (let j = 0; j < 5; j++)
      oval(
        thorax,
        j % 2 ? m.claw : m.fur,
        0,
        0,
        -0.014 - j * 0.004,
        0.011 - j * 0.001,
        0.01 - j * 0.001,
        0.007,
        10,
      )
    for (const s of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const joint = group(thorax, s * 0.006, 0, 0)
        joint.scale.x = s
        wing(joint, m, j === 1, close)
        wings.push({ joint, s, j })
      }
      if (!close) continue
      oval(thorax, m.eye, s * 0.009, 0.002, 0.031, 0.005, 0.006, 0.005)
      oval(thorax, m.eye, s * 0.003, 0.008, 0.03, 0.002, 0.002, 0.002)
      cord(
        thorax,
        m.claw,
        [
          [s * 0.004, 0, 0.031],
          [s * 0.005, -0.003, 0.04],
          [0, -0.004, 0.044],
        ],
        [0.0026, 0.002, 0.0003],
        6,
      )
      const tip = (f) => [s * (0.004 + 0.038 * f), 0.009 + 0.041 * f, 0.027 + 0.029 * f]
      cord(thorax, m.fur, [tip(0), tip(0.5), tip(1)], [0.0014, 0.0007, 0.0002], 5)
      for (let j = 1; j < 12; j++) {
        const [x, y, z] = tip(j / 12)
        cord(
          thorax,
          m.fur,
          [
            [x, y, z],
            [x + s * 0.004, y - 0.002, z + 0.003],
            [x + s * 0.009, y - 0.003, z + 0.009],
          ],
          [0.00074, 0.0005, 0.0001],
          4,
          4,
        )
      }
      for (let j = 0; j < 3; j++) {
        const z = 0.018 - j * 0.015
        cord(
          thorax,
          m.hair,
          [
            [0.009 * s, 0, z],
            [0.023 * s, -0.005, z * 1.4],
            [0.018 * s, -0.019, z * 1.97],
            [0.024 * s, -0.034, z * 2.14],
            [s * 0.019, -0.037, z * 2.23],
          ],
          [0.0019, 0.0013, 0.001, 0.0005, 0.00015],
          5,
          9,
        )
      }
    }
    flock.push({ thorax, wings })
  }
  return {
    head,
    front: 0.12,
    update(p, t, dt, a, run) {
      const attack = p.intent === 'swarm' || p.impact
      head.position.y = 1.64 + 0.13 * sin(t * 2.2)
      flock.forEach(({ thorax, wings }, i) => {
        const phi = t * (1.41 + 0.066 * i) + 2.39996 * i,
          r = i === 0 ? 0.043 : 0.31 + 0.027 * i
        thorax.position.set(
          r * sin(phi),
          r * cos(phi * 1.72) + 0.052 * sin(19 * t + i),
          i === 0 ? 0.22 : r * cos(phi) + 0.08 * sin(phi * 4.3),
        )
        thorax.rotation.set(-0.37 + 0.18 * sin(phi), 0.68 * cos(phi), 0.33 * sin(phi * 2.8))
        const flap = t * ((attack ? 53 : 39) + i * 0.92) + 2.3 * i
        for (const { joint, s, j } of wings) {
          joint.rotation.z = s * (0.21 + 0.91 * sin(flap - j * 0.68))
          joint.rotation.y = s * (0.11 + 0.21 * cos(flap - j * 0.46))
        }
      })
    },
  }
}

// 新增六种追兵是市话局录像中的异常。肢节与线束都随行进距离摆动。
function interference(index, root, m) {
  const head = group(root),
    movers = []
  const glow = new T.MeshStandardMaterial({ color: 0xffbe77, emissive: 0xf27b27, roughness: 0.18 })
  const metal = new T.MeshStandardMaterial({ color: 0x483d36, metalness: 0.65, roughness: 0.4 })
  const wire = (g, pts, r = 0.019, mat = m.hair) =>
    cord(
      g,
      mat,
      pts,
      pts.map((_, i) => r * (1 - (0.68 * i) / pts.length)),
      6,
      10,
    )
  if (index === 0) {
    // 断开的电话线结成一具背部弓起的支架，中央有一枚旋转的拨号盘。
    for (let i = 0; i < 29; i++) {
      const k = i * 2.4
      wire(
        head,
        [
          [0.09 * cos(k), 0.25, 0.08 * sin(k)],
          [0.28 * cos(k), 0.04, 0.2 * sin(k)],
          [0.165 * cos(k + 0.7), -0.29, 0.14 * sin(k + 0.7)],
          [0.08 * cos(k), -0.55, -0.16],
          [0.2 * cos(k), -0.98, -0.19],
        ],
        0.037,
        i % 6 ? m.hair : metal,
      )
    }
    const disc = group(head, 0, 0.03, 0.205)
    oval(disc, m.pit, 0, 0, 0, 0.191, 0.191, 0.076)
    mesh(disc, new T.TorusGeometry(0.152, 0.017, 9, 38), metal, 0, 0, 0.071)
    for (let i = 0; i < 10; i++)
      oval(
        disc,
        i === 0 ? glow : m.claw,
        0.12 * cos(i * 0.628),
        0.12 * sin(i * 0.628),
        0.069,
        0.021,
        0.021,
        0.012,
      )
    for (let i = 0; i < 6; i++) {
      const sign = i % 2 ? 1 : -1,
        pair = i >> 1
      const joint = group(head, 0.16 * sign, -0.2 - pair * 0.32, 0)
      const h = 1.56 - pair * 0.32
      for (let k = 0; k < 5; k++)
        wire(
          joint,
          [
            [0, 0, 0.017 * k],
            [sign * (0.4 + pair * 0.05), 0.22 - 0.15 * pair, 0.02 * k - 0.3],
            [sign * (0.56 + 0.032 * k), -0.35, 0.34 - pair * 0.25],
            [sign * 0.36, -h, 0.44 - 0.36 * pair],
            [sign * 0.42, -h - 0.036, 0.69 - 0.36 * pair],
          ],
          0.027,
          k ? m.hair : metal,
        )
      movers.push((t, stride, run) => {
        joint.rotation.x = (0.09 + 0.26 * run) * sin(stride + i * 2.63)
        joint.rotation.z = 0.087 * cos(3 * t + i)
      })
    }
    for (let i = 0; i < 15; i++) {
      const k = i * 7.1,
        a = group(head)
      wire(
        a,
        [
          [0.14 * cos(k), 0.08, 0.1 * sin(k)],
          [0.33 * cos(k), 0.43 * sin(k), -0.12],
          [0.5 * cos(k + 0.72), 0.43 * sin(k + 0.72), -0.34],
          [0.61 * cos(k), 0.29 * sin(k), -0.45],
        ],
        0.014,
      )
      movers.push((t) => {
        a.rotation.y = 0.28 * sin(t * 3 + k)
      })
    }
    movers.push((t) => {
      disc.rotation.z = sin(t * 3.2) * 0.74
    })
  } else if (index === 2) {
    const skin = m.ashen.clone()
    skin.color.setHex(0x618e88)
    skin.roughness = 0.19
    oval(head, skin, 0, 0, 0, 0.31, 0.26, 0.45)
    const jaw = group(head, 0, 0.04, 0.37)
    jaw.rotation.x = -0.24
    let immersion = 0,
      leap = 0
    movers.push((t, stride, run, actor, dt) => {
      const dive = actor.intent === 'submerge',
        breach = actor.intent === 'breach'
      immersion += ((dive ? 1 : 0) - immersion) * (1 - Math.exp(-dt * 7))
      leap += ((breach ? 1 : 0) - leap) * (1 - Math.exp(-dt * 13))
      head.position.y += -0.68 * immersion + 0.28 * leap
      head.rotation.x += 0.62 * immersion - 0.43 * leap
      jaw.rotation.x = -0.24 + 0.21 * immersion - 0.56 * leap + 0.035 * sin(t * 5)
    })
    mouth(jaw, m, 0.18, 0.16, 0.035)
    for (const side of [-1, 1]) {
      oval(head, m.eye, side * 0.196, 0.17, 0.225, 0.061, 0.048, 0.072)
      for (let i = 0; i < 4; i++) {
        const fin = group(head, side * 0.2, 0, -i * 0.15)
        wire(
          fin,
          [
            [0, 0, 0],
            [0.31 * side, 0.15, 0.025],
            [0.49 * side, -0.07, -0.16],
            [0.73 * side, -0.2, -0.5],
          ],
          0.066,
          skin,
        )
        movers.push((t, stride) => {
          fin.rotation.y = side * (0.43 * sin(t * 3 + stride - i) + immersion * 0.66 + leap * 0.4)
          fin.rotation.z = side * (0.18 * sin(t * 4 - i) - 0.36 * immersion + 0.15 * leap)
        })
      }
    }
    for (let i = 0; i < 14; i++) {
      const a = group(head, 0, 0, -0.25 - i * 0.111)
      const r = 0.24 - i * 0.014
      oval(a, skin, 0, 0, 0, r, r * 0.84, 0.18)
      oval(a, m.bone, 0, r * 0.91, 0, 0.012, 0.049, 0.069)
      movers.push((t, stride) => {
        a.position.x = i * (0.027 + 0.018 * leap) * sin(t * 3 + stride - i * 0.57)
        a.position.y = 0.045 * cos(t * 3 - i)
      })
    }
  } else if (index === 3) {
    const wheel = group(head)
    wheel.rotation.y = PI / 2
    mesh(wheel, new T.TorusGeometry(0.415, 0.163, 16, 48), m.hair, 0, 0, 0)
    mesh(wheel, new T.TorusGeometry(0.289, 0.038, 12, 36), metal, 0, 0, 0)
    for (let i = 0; i < 24; i++) {
      const n = group(wheel)
      n.rotation.z = (i * PI) / 12
      mesh(n, new T.BoxGeometry(0.097, 0.053, 0.25), m.pit, 0, 0.565, 0)
      if (i % 3 === 0) mesh(n, new T.BoxGeometry(0.043, 0.32, 0.044), metal, 0, 0.14, 0)
    }
    movers.push((t, stride) => (wheel.rotation.x = stride * 0.49))
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1,
        b = i >> 1,
        n = group(head, 0.12 * s, 0, 0)
      wire(
        n,
        [
          [0, 0, 0],
          [s * 0.51, 0.13, 0.42 - b * 0.42],
          [s * 0.8, -0.2, 0.55 - b * 0.55],
          [s * 0.64, -0.58, 0.62 - b * 0.62],
        ],
        0.077,
        metal,
      )
      oval(n, b === 0 ? glow : m.claw, 0.45 * s, 0.18, 0.48 - b * 0.48, 0.087, 0.08, 0.08)
      movers.push((t, stride, run) => (n.rotation.x = (0.1 + 0.25 * run) * sin(stride + i * 2)))
    }
  } else if (index === 5) {
    oval(head, m.pit, 0, 0, 0, 0.19, 0.49, 0.21)
    for (let i = 0; i < 47; i++) {
      const a = group(head),
        k = i * 2.4
      const sheet = mesh(
        a,
        new T.PlaneGeometry(0.16 + 0.04 * sin(i), 0.27, 4, 3),
        i % 4 ? m.bone : m.vein,
        0.24 + 0.19 * cos(k),
        0,
        0,
      )
      sheet.rotation.y = PI * 0.42
      const pos = sheet.geometry.attributes.position
      for (let j = 0; j < pos.count; j++) pos.setZ(j, 0.046 * sin(i + j * 0.7))
      sheet.geometry.computeVertexNormals()
      movers.push((t, stride, run) => {
        a.rotation.y = k + t * (1.32 + i * 0.014) + 0.15 * stride
        a.position.y = sin(k + t * 0.91) * 0.69
        sheet.rotation.z = 0.44 * sin(t * 5 + i) + run
      })
    }
    for (let i = -2; i <= 2; i++)
      oval(head, glow, i * 0.047, 0.13, 0.193, 0.009, 0.15 - 0.035 * Math.abs(i), 0.018)
  } else if (index === 8) {
    oval(head, m.bone, 0, 0, 0, 0.157, 0.232, 0.127)
    for (const s of [-1, 1]) {
      oval(head, m.pit, s * 0.063, 0.042, 0.114, 0.042, 0.022, 0.013).rotation.z = s * 0.3
      const n = group(head, s * 0.2, -0.36, 0)
      wire(
        n,
        [
          [0, 0, 0],
          [0.27 * s, -0.18, -0.04],
          [0.46 * s, -0.27, 0.27],
          [0.51 * s, -0.16, 0.57],
        ],
        0.08,
        m.hair,
      )
      digits(group(n, 0.51 * s, -0.16, 0.56), m, s)
      movers.push((t, stride, run) => (n.rotation.x = 0.51 * sin(t * 2 + s) + 0.38 * run))
    }
    oval(head, m.pit, 0, -0.089, 0.115, 0.023, 0.044, 0.01)
    for (let i = 0; i < 27; i++) {
      const k = i * 2.4,
        n = group(head)
      wire(
        n,
        [
          [0, -0.19, -0.02],
          [0.25 * cos(k), -0.35, 0.15 * sin(k)],
          [0.145 * cos(k), -0.73, 0.11 * sin(k)],
          [0.35 * cos(k), -1.48, 0.28 * sin(k) - 0.22],
        ],
        0.115,
        i % 3 ? m.hair : m.gum,
      )
      movers.push((t) => (n.rotation.x = 0.06 * sin(t * 2.1 + k)))
    }
  } else {
    const core = group(head)
    mouth(core, m, 0.162, 0.29, 0.119)
    for (let i = 0; i < 18; i++) {
      const s = i % 2 ? 1 : -1,
        j = i >> 1,
        n = group(head, s * 0.07, -j * 0.115, -j * 0.055)
      wire(
        n,
        [
          [0, 0, 0],
          [0.35 * s, 0.13, -0.09],
          [0.53 * s, 0.04, 0.12],
          [0.22 * s, -0.05, 0.27],
        ],
        0.047,
        m.bone,
      )
      movers.push((t) => (n.rotation.y = s * 0.26 * sin(t * 4 - j * 0.45)))
    }
    for (const s of [-1, 1])
      wire(
        head,
        [
          [0.18 * s, -0.21, 0],
          [0.72 * s, -0.37, 0.31],
          [0.55 * s, -1.47, 0.49],
        ],
        0.086,
        m.ashen,
      )
  }
  const base = { 0: 1.84, 2: 0.37, 3: 0.6, 5: 1.26, 8: 1.77, 9: 1.51 }[index]
  return {
    head,
    front: 0.36,
    update(p, t, dt, stride, run) {
      if (p.intent === 'curtain') return
      head.position.y = base + 0.046 * sin(t * 3 + stride)
      head.rotation.z = 0.06 * sin(t * 2 + stride * 0.5)
      head.rotation.x = 0.15 * run
      for (const fn of movers) fn(t, stride, run, p, dt)
    },
  }
}

export const species = {
  0: 'wire',
  2: 'wake',
  3: 'axle',
  5: 'ash',
  8: 'mask',
  9: 'reverb',
  1: 'hound',
  4: 'clump',
  6: 'smiler',
  7: 'deathmoth',
}
export function fauna(index, tex, variant = 0) {
  const root = new T.Group()
  const build = { 1: hound, 4: clump, 6: smiler, 7: moths }[index]
  root.userData.species = species[index] || 'none'
  if (!species[index])
    return {
      root,
      head: root,
      front: 0,
      update() {
        root.visible = false
      },
    }
  const parts = build ? build(root, materials(tex)) : interference(index, root, materials(tex))
  bindRigid(root)
  let stride = variant * 0.81,
    run = 0,
    prev
  const act = parts.update
  return {
    ...parts,
    root,
    update(p, t, dt) {
      const dist = prev ? Math.hypot(p.x - prev.x, p.z - prev.z) : 0
      prev = { x: p.x, z: p.z }
      const step = dist < 1 ? dist : 0
      stride += step * (index === 1 ? 4.68 : 3.71)
      run += (clamp(step / Math.max(0.001, dt) / 2.55) - run) * (1 - Math.exp(-12 * dt))
      act(p, t + variant * 1.21, dt, stride, run)
    },
  }
}
