import { wardrobe } from './wardrobe.js'
import { uniform, glove } from './regalia.js'
import { fracture } from './fracture.js'
import { jawLining } from './maw.js'
import { mantle, leads } from './drape.js'
import * as T from './vendor/three.module.min.js'
import { random } from './surfaces.js'

// 环形截面放样。每圈可独立控制厚度、前倾、下摆磨损和径向褶皱。
export function sculpt(
  tex,
  root,
  rings,
  tint,
  { fold = 0.02, wear = 0, mask = false, side = 0, rough = 0.79, skin = false } = {},
) {
  const g = new T.BufferGeometry(),
    pts = [],
    colors = [],
    uv = [],
    tri = []
  const steps = mask ? 144 : wear ? 88 : 44
  const start = new T.Color(tint)
  // 在肩部、手肘和长袍上补截面，给衣褶和缝线独立的几何起伏。
  if (!mask) {
    const dense = []
    for (let j = 0; j < rings.length - 1; j++) {
      const a = rings[j],
        b = rings[j + 1]
      const count = Math.max(1, Math.ceil((b[0] - a[0]) / (wear ? 0.027 : 0.047)))
      for (let k = 0; k < count; k++)
        dense.push(
          Array.from({ length: 4 }, (_, i) => (a[i] || 0) * (1 - k / count) + ((b[i] || 0) * k) / count),
        )
    }
    rings = [...dense, rings.at(-1)]
  }
  for (let j = 0; j < rings.length; j++) {
    const [y, rx, rz, offset = 0] = rings[j]
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps - 0.5) * Math.PI * 2,
        u = Math.sin(a),
        v = Math.cos(a)
      const wave =
        Math.cos(a * 11 + j * 0.09) + 0.55 * Math.sin(a * 21 - j * 0.07) + 0.37 * Math.cos(6 * a + j * 0.3)
      const grit = random(i % steps, j, 7)
      const wrinkle = wear
        ? 0.033 * Math.sin(58 * y + 5 * a + Math.sin(9 * a) * 1.72) + 0.016 * Math.cos(118 * y - 8 * a)
        : 0
      const k = 1 + wave * fold + (grit - 0.5) * (mask ? 0.008 : 0.044) + wrinkle
      const split = wear * random(i % steps, 83, 5) * Math.pow(1 - j / (rings.length - 1), 5)
      let x = u * rx * k + side * Math.sin(y * 7) * 0.015
      let z = v * rz * k + offset
      const damp = Math.min(
        1,
        Math.max(
          0,
          0.5 +
            0.33 * Math.cos(a * 7.7 + y * 6) +
            0.18 * Math.sin(a * 21.3 - y * 19) +
            0.14 * Math.sin(a * 41.5 + y * 8.4),
        ),
      )
      let shade = mask ? 0.965 + grit * 0.092 : 1.45 + grit * 0.27 + wave * 0.18
      if (wear) shade *= 0.76 + 0.31 * damp + 0.22 * Math.min(1, (y - rings[0][0]) * 2.5)
      if (mask && v > 0) {
        const nearEye = Math.pow((Math.abs(x) - 0.056) / 0.041, 2) + Math.pow((y - 0.112) / 0.027, 2)
        const groove = Math.exp(-nearEye)
        const nose = Math.exp(-Math.pow(x / 0.016, 2) - Math.pow((y - 0.075) / 0.056, 2))
        const arch = Math.exp(-Math.pow((Math.abs(x) - 0.061) / 0.044, 2) - Math.pow((y - 0.153) / 0.024, 2))
        const cheek = Math.exp(-Math.pow((Math.abs(x) - 0.086) / 0.037, 2) - Math.pow((y - 0.043) / 0.038, 2))
        z += nose * 0.029 - groove * 0.035 + arch * 0.014 + cheek * 0.013
        const furrow = Math.exp(
          -Math.pow((Math.abs(x) - 0.031 + 0.44 * (y - 0.045)) / 0.0057, 2) - Math.pow((y - 0.034) / 0.041, 2),
        )
        const stain = Math.exp(
          -Math.pow((Math.abs(x) - 0.055 - 0.004 * Math.cos(73 * y)) / 0.008, 2) -
            Math.pow((y - 0.058) / 0.072, 2),
        )
        z -= 0.0036 * furrow
        shade *= (1 - 0.74 * groove) * (1 - 0.28 * furrow - 0.25 * stain)
      }
      if (mask) uv.push(0.5 + x * 4.48 * (1 - 0.18 * Math.pow(x / 0.13, 4)), (y + 0.128) / 0.397 - 0.005)
      else uv.push((i / steps) * (wear > 0.2 ? 2.65 : 1.4), (y + split) * 2.05)
      pts.push(x, y + split, z)
      const rim = wear ? 1 - Math.min(1, (y - rings[0][0] + split * 0.3) * 3.45) : 0
      shade *= 1 - 0.46 * rim * (0.44 + damp)
      const grime = wear ? Math.max(0, damp - 0.55) * 1.58 + rim * 0.36 : 0
      colors.push(
        start.r * shade * (1 + 0.24 * grime),
        start.g * shade * (1 - 0.28 * grime),
        start.b * shade * (1 - 0.55 * grime),
      )
      if (j && i < steps) {
        if (mask && v > 0 && Math.pow((Math.abs(x) - 0.056) / 0.022, 2) + Math.pow((y - 0.112) / 0.007, 2) < 1)
          continue
        const b = j * (steps + 1) + i,
          c = b + 1,
          d = steps + 1
        tri.push(b - d, c - d, b, b, c - d, c)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(tri)
  g.computeVertexNormals()
  const material = skin ? 'brown_leather' : wear ? 'denim_fabric_05' : 'leather_white'
  const arm = tex[material + '-arm']
  const details = mask
    ? { map: tex.mask, bumpMap: tex.mask, bumpScale: 0.00175, roughnessMap: tex['leather_white-arm'] }
    : {
        map: tex[material],
        normalMap: tex[material + '-n'],
        normalScale: new T.Vector2(wear ? 0.7 : 0.56, wear ? 0.7 : 0.56),
        roughnessMap: arm,
        aoMap: arm,
        aoMapIntensity: 0.78,
      }
  const Surface = mask ? T.MeshPhysicalMaterial : T.MeshStandardMaterial
  const m = new T.Mesh(
    g,
    new Surface({
      ...details,
      ...(mask
        ? {
            clearcoat: 0.31,
            clearcoatRoughness: 0.24,
            clearcoatNormalMap: tex['leather_white-n'],
            clearcoatNormalScale: new T.Vector2(0.17, 0.17),
          }
        : {}),
      vertexColors: true,
      side: T.DoubleSide,
      roughness: wear ? 0.94 : rough,
    }),
  )
  root.add(m)
  return m
}
function strand(parent, pts, r, tint, rough = 0.53) {
  const g = new T.TubeGeometry(
    new T.CatmullRomCurve3(pts.map((v) => new T.Vector3(...v))),
    18,
    r,
    r > 0.01 ? 9 : 6,
  )
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: tint, roughness: rough }))
  parent.add(m)
  return m
}
export function entity({ body, head, bone, shape, kind, arms, legs, cables, tex, variant = 0, level = -1 }) {
  const shell = (...args) => sculpt(tex, ...args)
  const pale = kind === 'watch',
    brute = kind === 'rush',
    lamp = kind === 'light'
  const hips = body
  const spine = bone(hips, 0, 1.05, 0)
  body = bone(spine, 0, -1.05, 0)
  body.add(head)
  const forearms = [],
    shins = [],
    ankles = [],
    hands = [],
    fingers = [],
    wireSpecs = [],
    irises = []
  let veil, jaw, flexJaw, bulbLight, coilWire
  const coat = (
    pale
      ? [0x9a9d89, 0x706b62, 0x8a928d, 0x918279]
      : brute
        ? [0x623827, 0x462821, 0x70503c, 0x513028]
        : lamp
          ? [0x655039, 0x524435, 0x5b5d54, 0x664539]
          : [0x394446, 0x565646, 0x38443b, 0x433937]
  )[variant]
  const boneColor = pale ? 0xe2e5e0 : brute ? 0xb78b76 : 0xb6aba2
  const dark = 0x090806
  const brass = new T.MeshStandardMaterial({
    color: 0xd6ab74,
    map: tex.rusty_metal_04,
    normalMap: tex['rusty_metal_04-n'],
    roughnessMap: tex['rusty_metal_04-arm'],
    roughness: 0.75,
    metalness: 0.39,
  })
  function socket(parent, x, y, z, angle, tilt, size) {
    const ring = new T.Mesh(new T.TorusGeometry(size, size * 0.32, 8, 20), brass)
    ring.position.set(x, y, z)
    ring.rotation.set(tilt, angle, 0, 'YXZ')
    parent.add(ring)
    const hole = new T.Mesh(new T.CircleGeometry(size * 0.88, 20), new T.MeshStandardMaterial({ color: dark }))
    hole.position.z = size * 0.115
    ring.add(hole)
    return ring
  }
  head.position.set(brute ? -0.091 : 0.047, 1.88, 0.177)
  head.rotation.set(0.21, 0, pale ? -0.58 : brute ? 0.62 : 0.17)
  const robe = shell(
    body,
    [
      [pale ? 0.14 : brute ? 0.51 : 0.28, pale ? 0.37 : 0.317, 0.237, -0.082],
      [brute ? 0.69 : 0.53, 0.29, 0.21, -0.053],
      [0.79, 0.246, 0.164, -0.035],
      [1.03, 0.195, 0.137, -0.02],
      [1.23, 0.156, 0.127],
      [1.39, 0.191, 0.15, 0.015],
      [1.57, 0.251, 0.166, 0.055],
      [1.628, brute ? 0.394 : 0.32, 0.184, 0.044],
      [1.668, brute ? 0.399 : 0.329, 0.176, 0.047],
      [1.695, brute ? 0.347 : 0.31, 0.16, 0.053],
      [1.723, 0.286, 0.156, 0.054],
      [1.808, 0.182, 0.139, 0.072],
      [1.85, 0.079, 0.091, 0.116],
      [1.965, 0.071, 0.065, 0.142],
    ],
    coat,
    {
      fold: 0.061 + variant * 0.0027,
      wear: (brute ? 0.28 : 0.43) - 0.035 * variant,
      side: variant % 2 ? -1 : 1,
    },
  )
  shell(
    head,
    [
      [-0.12, 0.036, 0.046, 0],
      [-0.081, 0.127, brute ? 0.093 : 0.123, brute ? -0.054 : 0],
      [0.06, 0.156, brute ? 0.119 : 0.167, brute ? -0.036 : -0.017],
      [0.22, 0.144, 0.142, -0.019],
      [0.266, 0.106, 0.11, -0.019],
      [0.29, 0.012, 0.018, -0.012],
    ],
    0x12100e,
    { fold: 0.058 },
  )
  // Folded mantle: an open hood on the watcher, the cable receiver on the operator,
  // and broken protective ribs on the low-running emergency form.
  if (pale) veil = mantle(head, tex)
  if (kind === 'ear') {
    for (const s of [-1, 1]) {
      const cup = new T.Mesh(new T.CylinderGeometry(0.079, 0.096, 0.074, 30), brass)
      cup.rotation.z = Math.PI / 2
      cup.position.set(0.159 * s, 0.108, -0.008)
      head.add(cup)
      for (let u = 0; u < 3; u++) {
        const rubberRing = new T.Mesh(
          new T.TorusGeometry(0.078 - 0.009 * u, 0.0075, 8, 28),
          new T.MeshStandardMaterial({ color: 0x493c28, roughness: 0.57 }),
        )
        rubberRing.position.set((0.184 + 0.009 * u) * s, 0.108, -0.008)
        rubberRing.rotation.y = Math.PI / 2
        head.add(rubberRing)
      }
    }
    for (let j = 0; j < 3; j++)
      strand(
        head,
        [
          [-0.18, 0.12, -0.01],
          [-0.14, 0.282, -0.034],
          [0, 0.338, 0.038 * j - 0.04],
          [0.153, 0.266, -0.035],
          [0.179, 0.1, -0.011],
        ],
        0.012,
        0x342b22,
      )
    const wire = []
    for (let k = 0; k <= 87; k++) {
      const t = k / 87
      wire.push([
        0.188 + Math.cos(k * 1.13) * 0.013 + 0.081 * Math.sin(t * 3.14),
        0.054 - 0.71 * t,
        0.01 + 0.16 * t + Math.sin(k * 1.13) * 0.013,
      ])
    }
    const coil = new T.Mesh(
      new T.TubeGeometry(new T.CatmullRomCurve3(wire.map((p) => new T.Vector3(...p))), 200, 0.0043, 6),
      new T.MeshStandardMaterial({ color: 0x251d19 }),
    )
    head.add(coil)
    coil.geometry.translate(-0.188, -0.054, -0.01)
    coil.position.set(0.188, 0.054, 0.01)
    coilWire = coil
  }
  if (brute) {
    for (const side of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const h = 1.23 + i * 0.071,
          w = 0.25 + 0.023 * i
        strand(
          body,
          [
            [side * 0.081, h, 0.051],
            [side * w, h + 0.03, 0.16],
            [side * (w + 0.083), h + 0.1, -0.07],
            [side * (w + 0.05), h + 0.26, -0.18 - i * 0.035],
            [side * (w - 0.142), h + 0.34 + i * 0.021, -0.21 - i * 0.049],
          ],
          0.017 + 0.001 * i,
          i % 2 ? 0xbf9672 : 0x412519,
        )
      }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const y = 0.019 + i * 0.087
        const curve = [
          [0.147 * s, y, -0.052],
          [0.154 * s, y + 0.018, 0.068],
          [0.117 * s, y + 0.007, 0.152],
          [0.086 * s, y + 0.013, 0.174],
        ]
        if (i === 2) curve.push([0.036 * s, y + 0.003, 0.195], [0, y + 0.002, 0.199])
        if (i === 0 && s < 0) curve.push([0.073 * s, 0.013, 0.199], [0.036 * s, 0.029, 0.212])
        strand(head, curve, 0.0049, 0x673c26)
      }
    }
  }
  if (lamp) {
    // 巡夜人头部是拆开装配的旧探照灯。外圈有螺栓、散热片、防护金属丝与凹面反光杯。
    const steel = new T.MeshStandardMaterial({
      color: 0x926744,
      map: tex.rusty_metal_04,
      normalMap: tex['rusty_metal_04-n'],
      roughnessMap: tex['rusty_metal_04-arm'],
      roughness: 0.74,
      metalness: 0.44,
    })
    const mount = (g, z, mat = steel) => {
      const m = new T.Mesh(g, mat)
      m.position.set(0, 0.096, z)
      head.add(m)
      return m
    }
    mount(new T.CylinderGeometry(0.167, 0.131, 0.214, 40), 0.097).rotation.x = Math.PI / 2
    for (let i = 0; i < 5; i++) mount(new T.TorusGeometry(0.162 - i * 0.006, 0.009, 6, 40), 0.179 - i * 0.031)
    mount(new T.TorusGeometry(0.158, 0.019, 9, 48), 0.214)
    mount(new T.TorusGeometry(0.12, 0.015, 9, 48), 0.223)
    const bulb = mount(
      new T.SphereGeometry(0.126, 36, 20),
      0.198,
      new T.MeshStandardMaterial({
        color: 0x693213,
        roughness: 0.25,
        metalness: 0.15,
        emissive: 0xffab54,
        emissiveIntensity: 0.86,
        emissiveMap: tex.leather_white,
      }),
    )
    bulb.scale.z = 0.32
    bulbLight = bulb
    for (let i = 0; i < 10; i++) {
      const angle = i * 0.6283
      const screw = mount(new T.CylinderGeometry(0.009, 0.009, 0.018, 6), 0.233)
      screw.position.x = Math.cos(angle) * 0.156
      screw.position.y += Math.sin(angle) * 0.156
      screw.rotation.x = Math.PI / 2
    }
    for (let k = -3; k <= 3; k++) {
      const x = k * 0.035,
        h = Math.sqrt(0.135 ** 2 - x * x)
      strand(
        head,
        [
          [x, 0.096 - h, 0.223],
          [x, 0.096 - h * 0.62, 0.25],
          [x, 0.096 + h * 0.62, 0.25],
          [x, 0.096 + h, 0.223],
        ],
        0.004,
        0x746b5b,
      )
    }
    for (const s of [-1, 1]) {
      strand(
        head,
        [
          [0.14 * s, 0.08, 0.07],
          [0.21 * s, -0.014, 0.04],
          [0.197 * s, -0.11, -0.066],
          [0.16 * s, -0.32, 0.04],
          [0.11 * s, -0.49, 0.066],
        ],
        0.015,
        0x331e12,
      )
      for (let j = 0; j < 6; j++) {
        strand(
          head,
          [
            [0.13 * s, 0.13, 0.05],
            [0.17 * s, 0.05, j * 0.017 - 0.14],
            [0.2 * s, -0.11, -0.04],
            [0.22 * s, -0.38 - j * 0.02, 0.065],
            [0.25 * s, -0.56, -0.019],
          ],
          0.005,
          0x292421,
        )
      }
    }
  } else {
    const sections = []
    for (let i = 0; i <= 84; i++) {
      const t = i / 84,
        w = Math.pow(Math.max(0.001, Math.sin(Math.PI * t)), 0.47)
      sections.push([t * 0.397 - 0.128, 0.134 * w * (0.64 + 0.57 * t), 0.122 * w, 0.081])
    }
    if (brute) {
      // 上釉的外壳从旧裂缝断开。下颌绕耳下的铆钉转动，牙齿留在各自的颌骨上。
      const cut = 26
      fracture(
        shell(head, sections.slice(cut), boneColor, { mask: true, fold: 0.005, rough: 0.55 }),
        variant,
        true,
      )
      jaw = bone(head, 0, -0.004, 0.013)
      shell(jaw, sections.slice(0, cut), 0x987961, { mask: true, fold: 0.012, rough: 0.53 })
      flexJaw = jawLining(head, jaw, tex)
    } else
      fracture(
        shell(head, sections, boneColor, {
          mask: true,
          fold: 0.004,
          rough: (pale ? 0.31 : 0.45) + variant * 0.037,
        }),
        variant,
      )
    for (const s of [-1, 1]) {
      socket(head, s * 0.108, 0.139, 0.14, s * 0.99, -0.14, 0.007)
      shape(head, 0x040202, s * 0.056, 0.11, 0.142, 0.054, 0.023, 0.025).rotation.z = 0.11 * s
      const iris = bone(head, s * 0.056, 0.111, 0.156)
      irises.push(iris)
      const glass = shape(iris, 0x372b20, 0, 0, 0.001, 0.011, 0.012, 0.009)
      glass.material.roughness = 0.092
      const glint = shape(iris, 0xb29368, 0.001, 0.002, 0.006, 0.0037, 0.0038, 0.0023)
      glint.material.emissive.set(pale ? 0xceb185 : 0xb28c56)
      // 锔瓷铜钉贴着鬓角，暗线藏在颧骨后面。
      for (let j = 0; j < 3; j++) {
        const x = s * (0.089 + 0.004 * j),
          y = 0.169 + 0.012 * j
        const fixing = new T.Mesh(new T.BoxGeometry(0.014, 0.0029, 0.0034), brass)
        fixing.position.set(x, y, 0.164 - j * 0.007)
        fixing.rotation.set(-0.35, s * 0.701, s * 0.277)
        head.add(fixing)
      }
      strand(
        head,
        [
          [s * 0.031, -0.06, 0.178],
          [s * 0.08, -0.086, 0.132],
          [s * 0.138, 0.01, 0.039],
          [s * 0.157, 0.15, -0.05],
          [s * 0.09, 0.231, -0.109],
        ],
        0.012,
        dark,
      )
    }
    if (!brute) {
      for (let i = -1; i <= 1; i++) {
        const x = i * 0.037,
          z = i === 0 ? 0.185 : 0.176
        socket(head, x, -0.033, z, i * 0.53, 0.48, 0.0076)
        if (pale) {
          if (i === 0) continue
          const stitch = [
            [x, -0.032, z],
            [x * 0.87, -0.048, z + 0.011],
            [x * 0.31, -0.041, 0.198],
            [0, -0.032, 0.185],
          ]
          strand(head, stitch, 0.00181, 0x582313, 0.78)
        } else {
          wireSpecs.push([
            [x, -0.034, z + 0.004],
            0.529 + 0.067 * Math.abs(i),
            i === 0 ? 0.0038 : 0.0028,
            i === 0 ? 0x2d231c : 0x171415,
            [x * 2, 1.476 + i * 0.046, 0.217],
            0.079 + 0.02 * i,
          ])
        }
      }
    }
    for (let i = 0; i < (pale ? 12 : 25); i++) {
      const side = i % 2 ? 1 : -1,
        theta = random(i, 6) * 1.08 - 0.5
      const s = side * (0.133 + random(i, 5) * 0.046)
      const y = 0.217 - 0.081 * random(i, 66)
      const point = [s, y, Math.sin(theta) * 0.091]
      const len = 0.33 + random(i, 39, variant * 31) * 0.51
      const root = [side * 0.052, 0.254, -0.019]
      strand(
        head,
        [root, [side * 0.094, 0.245, -0.016], [s, 0.211, point[2]], point],
        0.0042,
        i % 4 ? 0x1d1613 : 0x433328,
      )
      wireSpecs.push([point, len, 0.0024 + random(i, 72) * 0.0037, i % 6 ? 0x1b1716 : 0x45382d])
    }
  }
  const overcoat = uniform({ body, tex, kind, brass, wireSpecs, variant })
  const digitsRig = glove(tex, kind)
  const filaments = wireSpecs.length ? leads(head, body, tex, wireSpecs) : null
  // 隔离服的外翻领口、折边与铆接扣。分开建模，斜射光下保留衣料与旧铜的明暗差别。
  if (!pale)
    for (const s of [-1, 1]) {
      const edge = [
        [s * 0.082, 1.85, 0.1],
        [s * 0.161, 1.808, 0.125],
        [s * 0.216, 1.738, 0.16],
        [s * 0.133, 1.647, 0.227],
        [s * 0.068, 1.559, 0.247],
        [s * 0.026, 1.484, 0.19],
      ]
      const trim = strand(body, edge, 0.017, pale ? 0x796f60 : 0x443c31, 0.91)
      trim.material.map = tex.brown_leather
      trim.material.normalMap = tex['brown_leather-n']
      const seam = strand(
        body,
        edge.map(([x, y, z]) => [x + s * 0.015, y, z + 0.009]),
        0.0035,
        0xaa8f70,
      )
      seam.material.map = tex.leather_white
      socket(body, s * 0.136, 1.648, 0.244, s * 0.43, -0.17, 0.011)
      socket(body, s * 0.075, 1.569, 0.261, s * 0.29, 0.02, 0.009)
    }
  for (let k = 0; k < (brute ? 7 : 0); k++) {
    const y = 1.33 + k * 0.052
    strand(
      body,
      [
        [-0.184, y + 0.024, 0.092],
        [-0.122, y + 0.006, 0.157],
        [0.018, y - 0.028, 0.193],
        [0.179, y + 0.02, 0.152],
        [0.215, y + 0.067, 0.067],
      ],
      0.013,
      k % 3 ? 0x221e19 : 0x49362b,
    )
  }
  for (let i = 0; i < (pale ? 7 : brute ? 23 : 17); i++) {
    const a = i * 2.4,
      u = Math.sin(a) * 0.214,
      v = brute ? Math.cos(a) * 0.153 : -0.035 - 0.114 * Math.abs(Math.cos(a)),
      L = 0.59 + random(i, 54, variant * 73) * (1.06 - 0.029 * variant)
    const pts = [
      [u * 0.74, 0.066, v],
      [u * 1.58, -0.14, v * 1.41],
      [u * 1.29, -L * 0.48, v * 1.59],
      [u * 1.13, -L * 0.72, v * 1.4],
      [u * 1.1, -L, v * 1.73],
    ]
    const cable = strand(body, pts, 0.005 + random(i, 3) * 0.008, i % 5 ? dark : 0x42271a)
    cable.position.y = 1.68
    cables.push(cable)
  }
  for (const s of [-1, 1]) {
    const leg = bone(hips, 0.114 * s, 1.028, -0.027)
    const shin = bone(leg, 0, -0.524, 0)
    const ankle = bone(shin, 0, -0.524, 0)
    legs.push(leg)
    shins.push(shin)
    ankles.push(ankle)
    shell(
      leg,
      [
        [-0.55, 0.047, 0.055, 0.012],
        [-0.48, 0.056, 0.068, 0.024],
        [-0.3, 0.064, 0.067],
        [-0.14, 0.081, 0.079],
        [0.03, 0.082, 0.097],
      ],
      0x322d26,
      { fold: 0.058, side: s, rough: 0.67 },
    )
    shell(
      shin,
      [
        [-0.55, 0.033, 0.039],
        [-0.48, 0.035, 0.04],
        [-0.35, 0.039, 0.041, -0.005],
        [-0.166, 0.056, 0.066, -0.01],
        [-0.104, 0.052, 0.063, -0.01],
        [0.018, 0.048, 0.059, 0.019],
      ],
      0x574436,
      { fold: 0.056, side: s, skin: true },
    )
    shape(ankle, 0x342c24, 0, -0.029, 0.062, 0.107, 0.122, 0.264)
    shape(ankle, 0x131312, 0, -0.068, 0.071, 0.117, 0.041, 0.274)
    for (const t of [-1, 1])
      strand(
        shin,
        [
          [0.033 * s, -0.05, 0.027 * t],
          [0.039 * s, -0.22, 0.033 * t],
          [0.022 * s, -0.47, 0.022 * t],
          [0.014 * s, -0.553, 0.155],
        ],
        0.005,
        0x58433a,
      )
    const arm = bone(body, s * (brute ? 0.35 : 0.291), 1.641, 0.048)
    arms.push(arm)
    shell(
      arm,
      [
        [-0.684, 0.056, 0.068, 0],
        [-0.527, 0.056, 0.049, -0.018],
        [-0.35, 0.079, 0.071],
        [-0.212, 0.075, 0.084],
        [0.007, 0.096, 0.098],
        [0.073, 0.048, 0.048],
      ],
      coat,
      { fold: 0.108, wear: 0.18, side: s },
    )
    const fore = bone(arm, 0, -0.538, 0)
    fore.rotation.x = -0.38
    forearms.push(fore)
    const hand = bone(fore, 0, -0.604, 0)
    hands.push(hand)
    const digits = []
    fingers.push(digits)
    shell(
      fore,
      [
        [-0.631, 0.029, 0.035],
        [-0.483, 0.026, 0.034],
        [-0.332, 0.043, 0.041],
        [-0.18, 0.065, 0.061],
        [0.04, 0.042, 0.047],
      ],
      pale ? 0x9b8d73 : brute ? 0x92513f : 0x74614e,
      { fold: 0.077, side: s, skin: true, rough: 0.72 },
    )
    for (let k = 0; k < 4; k++)
      strand(
        fore,
        [
          [s * 0.042, -0.134, k * 0.018 - 0.03],
          [s * 0.05, -0.22, k * 0.018 - 0.036],
          [s * 0.03, -0.411, k * 0.012 - 0.012],
          [s * 0.024, -0.65, k * 0.012 - 0.025],
        ],
        0.006,
        dark,
      )
    digitsRig.forearm(fore, s)
    shell(
      hand,
      [
        [-0.155, 0.034, 0.017, 0.042],
        [-0.113, 0.058, 0.033, 0.03],
        [-0.058, 0.051, 0.031, 0.015],
        [0.025, 0.031, 0.034, -0.006],
      ],
      pale ? 0xa79e87 : 0x765645,
      { skin: true, fold: 0.038, side: s },
    )
    for (let k = 0; k < 5; k++) digits.push(digitsRig.finger(hand, k, s, bone))
  }
  // 单独保留活动的机芯、吊牌与听筒悬挂点，刚性细节由蒙皮合批。
  const shutters = []
  let tag, pendant
  if (lamp) {
    const irisMetal = new T.MeshStandardMaterial({
      color: 0x7b6452,
      map: tex.rusty_metal_04,
      normalMap: tex['rusty_metal_04-n'],
      roughness: 0.37,
      metalness: 0.66,
    })
    const pivot = bone(head, 0, 0.096, 0.242)
    for (let i = 0; i < 10; i++) {
      const angle = (i * Math.PI) / 5
      const hinge = bone(pivot, 0.103 * Math.cos(angle), 0.103 * Math.sin(angle), i * 0.00025)
      const leaf = new T.Mesh(new T.RingGeometry(0.012, 0.079, 9, 1, -0.605, 1.21), irisMetal)
      leaf.rotation.z = Math.PI
      hinge.add(leaf)
      hinge.rotation.z = angle
      shutters.push(hinge)
    }
    for (const radius of [0.101, 0.113, 0.141]) {
      const ring = new T.Mesh(new T.TorusGeometry(radius, 0.0032, 8, 48), brass)
      ring.position.set(0, 0.096, 0.247)
      head.add(ring)
    }
  }
  if (pale) {
    const porcelain = new T.MeshStandardMaterial({
      color: 0xc9c3a7,
      roughness: 0.27,
      roughnessMap: tex['leather_white-arm'],
    })
    // 釉面碎口、眼眶下的潮痕与反光泪珠。
    for (const s of [-1, 1]) {
      const lid = [
        [0.028 * s, 0.106, 0.174],
        [0.043 * s, 0.101, 0.164],
        [0.061 * s, 0.1, 0.155],
        [0.077 * s, 0.108, 0.151],
      ]
      const rim = strand(head, lid, 0.0021, 0x4d302b, 0.23)
      rim.material.map = tex.leather_white
      for (let i = 0; i < 3; i++) {
        const length = 0.023 + i * 0.012
        const x = s * (0.052 + i * 0.008)
        const drop = strand(
          head,
          [
            [x, 0.105, 0.151],
            [x, 0.084, 0.174],
            [x + s * 0.001, 0.072, 0.183 - i * 0.004],
            [x + s * 0.003, 0.072 - length, 0.189 - i * 0.005],
          ],
          0.0014,
          0x381e1d,
          0.21,
        )
        drop.material.map = tex.leather_white
        const bead = new T.Mesh(new T.SphereGeometry(0.0024, 10, 8), porcelain)
        bead.position.set(x + s * 0.003, 0.072 - length, 0.189 - i * 0.005)
        bead.scale.y = 1.6
        head.add(bead)
      }
    }
    for (const sign of [-1, 1]) {
      const line = strand(
        body,
        [
          [sign * 0.16, 1.714, 0.088],
          [sign * 0.115, 1.64, 0.23],
          [sign * 0.044, 1.455, 0.233],
          [0, 1.408, 0.213],
        ],
        0.005,
        0x596059,
      )
      line.material.map = tex.leather_white
    }
    tag = bone(body, 0, 1.413, 0.215)
    const clip = new T.Mesh(new T.TorusGeometry(0.019, 0.004, 6, 16), brass)
    tag.add(clip)
    const plate = new T.Mesh(new T.BoxGeometry(0.131, 0.092, 0.009), porcelain)
    plate.position.y = -0.061
    tag.add(plate)
    shape(tag, 0x302f2c, -0.035, -0.061, 0.006, 0.039, 0.057, 0.002, 'box')
    for (let i = 0; i < 5; i++)
      shape(tag, 0x483d30, 0.021, -0.039 - i * 0.011, 0.006, 0.056 - (i % 3) * 0.007, 0.004, 0.002, 'box')
    // 管路绕过肩胛，另一头固定在腕带上，跟随各自骨节。
    for (let i = 0; i < 2; i++) {
      const tube = strand(
        body,
        [
          [0.142, 1.7, 0.143],
          [0.26, 1.603, 0.218],
          [0.31 + i * 0.021, 1.304, 0.276],
          [0.219, 0.985 - i * 0.093, 0.235],
          [0.136, 1.126, 0.128],
        ],
        0.0054,
        i ? 0x8a3d2a : 0xb5aa80,
        0.24,
      )
      tube.material.map = tex.leather_white
    }
    for (const arm of forearms)
      for (const y of [-0.314, -0.348]) {
        const strap = new T.Mesh(new T.CylinderGeometry(0.046, 0.047, 0.024, 28), porcelain)
        strap.position.y = y
        arm.add(strap)
      }
  }
  if (kind === 'ear') {
    pendant = bone(head, -0.186, 0.063, 0.007)
    // 折断的听筒吊在面罩左侧，线芯与铆钉材质不同。
    for (let i = -1; i < 2; i++) {
      const lead = strand(
        pendant,
        [
          [i * 0.006, 0, 0],
          [-0.026 + i * 0.012, -0.082, 0.017],
          [-0.018 + i * 0.012, -0.188, 0.072],
          [0, -0.256, 0.081],
        ],
        0.0033,
        i ? 0x492820 : 0x9e6a38,
      )
      lead.material.map = tex.rusty_metal_04
    }
    const jack = new T.Mesh(new T.CylinderGeometry(0.016, 0.013, 0.082, 16), brass)
    jack.position.set(0, -0.289, 0.081)
    pendant.add(jack)
    const mouth = strand(
      head,
      [
        [0.176, 0.097, 0.052],
        [0.199, 0.024, 0.087],
        [0.143, -0.059, 0.197],
        [0.023, -0.042, 0.24],
      ],
      0.006,
      0x392c23,
      0.3,
    )
    mouth.material.map = tex.rusty_metal_04
    const mic = new T.Mesh(new T.CylinderGeometry(0.022, 0.024, 0.057, 18), brass)
    mic.rotation.z = 1.57
    mic.position.set(0.026, -0.041, 0.24)
    head.add(mic)
    for (let i = 0; i < 6; i++) {
      const ring = new T.Mesh(new T.TorusGeometry(0.023, 0.0018, 6, 16), brass)
      ring.position.set(0.004 + i * 0.008, -0.041, 0.24)
      ring.rotation.y = Math.PI / 2
      head.add(ring)
    }
  }
  const costume = level >= 0 ? wardrobe({ head, body, arms, level, tex, bone, brass }) : null
  const joints = {
    level,
    costume,
    shutters,
    tag,
    pendant,
    variant,
    overcoat,
    spine,
    head,
    arms,
    legs,
    cables,
    forearms,
    shins,
    ankles,
    hands,
    fingers,
    coat: robe,
    filaments,
    veil,
    jaw,
    flexJaw,
    irises,
    bulbLight,
    coilWire,
  }
  // 旧铜导线与绝缘外皮各有不同的反光和氧化痕迹。
  hips.traverse((m) => {
    if (!m.material || !m.geometry?.attributes.uv) return
    const mat = m.material
    if (mat.map || mat.normalMap || !mat.emissive || mat.emissive.getHex() !== 0) return
    if (m.geometry.type === 'TubeGeometry' || m.geometry.type === 'BoxGeometry') {
      mat.normalMap = tex['rust_coarse_01-n']
      mat.normalScale.set(0.44, 0.44)
      mat.roughnessMap = tex['rust_coarse_01-arm']
      mat.map = tex.rust_coarse_01
      mat.metalness = 0.23
      mat.roughness = 0.84
    } else {
      mat.map = tex.brown_leather
      mat.normalMap = tex['brown_leather-n']
      mat.roughnessMap = tex['brown_leather-arm']
    }
  })
  return joints
}
