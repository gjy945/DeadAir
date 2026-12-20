import * as T from './vendor/three.module.min.js'

const { sin, cos, PI } = Math
const tau = 2 * PI
const group = (parent, x = 0, y = 0, z = 0) => {
  const n = new T.Group()
  n.position.set(x, y, z)
  parent.add(n)
  return n
}
function part(parent, g, m, x = 0, y = 0, z = 0) {
  const n = new T.Mesh(g, m)
  n.position.set(x, y, z)
  parent.add(n)
  return n
}
const ridge = (x, w) => Math.exp(-(x * x) / (w * w))
function pipe(parent, m, points, r, length = 38) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  return part(parent, new T.TubeGeometry(curve, length, r, 10), m)
}

// 纸样从衣摆向领口放样。经线在受力点汇聚，裙摆的折痕从同一条缝延续到滚边。
export function drape(
  parent,
  source,
  profile,
  { flutes = 11, depth = 0.078, fray = 0, trim = 0, phase = 0, fold = 0, open = 0, res = 96 } = {},
) {
  const mat = source.clone()
  mat.vertexColors = true
  mat.envMapIntensity = 0.23
  mat.roughnessMap = null
  mat.roughness = Math.max(0.78, mat.roughness)
  mat.normalScale.set(1.55, 1.55)
  mat.side = T.DoubleSide
  const line = new T.CatmullRomCurve3(
    profile.map(([y, w, d]) => new T.Vector3(w, y, d)),
    false,
    'catmullrom',
    0.36,
  )
  const drift = new T.CatmullRomCurve3(
    profile.map(([, , , z = 0, x = 0]) => new T.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.36,
  )
  const pos = [],
    uv = [],
    rgb = [],
    id = []
  const n = res,
    h = Math.round(res * 0.76)
  for (let j = 0; j <= h; j++) {
    const v = j / h,
      b = line.getPoint(v),
      offset = drift.getPoint(v)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = (u - 0.5) * tau,
        edge = Math.abs(a)
      const hangs = (1 - v) ** 2
      const theta = a * (1 - open * hangs) + (open ? PI : 0)
      const t =
        theta +
        0.125 * sin(4 * v + phase + theta * 2) +
        0.062 * cos(7 * v + theta * 3) +
        0.027 * cos(16 * v - theta * 5)
      const pleat =
        cos(t * flutes + phase) +
        0.39 * sin(t * flutes * 2 + 0.72) +
        0.22 * sin(t * 4 + v * 13) +
        0.103 * sin(t * 6 + v * 38 + 2 * sin(5 * t))
      const lineY = v + 0.024 * cos(3 * theta + phase) + 0.015 * sin(5 * theta + v * 13)
      const tension =
        fold *
        (ridge(lineY - 0.69, 0.034) - 0.66 * ridge(lineY - 0.63, 0.021) + 0.63 * ridge(lineY - 0.78, 0.021))
      const amount = 1 + depth * pleat * (0.45 + 0.55 * hangs) + tension
      const tear =
        fray *
        (0.31 * sin(theta * 6) +
          0.21 * sin(theta * 13) +
          0.48 * sin(theta * 3 + phase) +
          0.12 * sin(theta * 31)) *
        hangs
      const x = offset.x + sin(theta) * b.x * amount
      const y = b.y + tear
      const z = offset.z + cos(theta) * b.z * amount
      pos.push(x, y, z)
      uv.push(u * 2, v * 1.48)
      const seam = Math.min(edge, PI - edge)
      const ao =
        (0.77 + 0.17 * pleat + 0.056 * sin(v * 21 + theta * 3)) *
        (1 - 0.42 * ridge(seam, 0.038)) *
        (1 - 0.26 * ridge(v - 0.955, 0.046)) *
        (1 - 0.28 * ridge(v, 0.053))
      const hem =
        trim &&
        (j === 3 ||
          j === 6 ||
          j === h - 5 ||
          i === 3 ||
          i === n - 3 ||
          (j > 6 && j < 15 && Math.abs(sin(i * 0.39) * 4 + 10 - j) < 1))
      if (hem) rgb.push(3.04 * ao, 3.74 * ao, 2.04 * ao)
      else rgb.push(ao, ao * 0.978, ao * 0.933)
      if (i && j) {
        const b = j * (n + 1) + i
        id.push(b - n - 2, b - n - 1, b, b - n - 2, b, b - 1)
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [k, data, size] of [
    ['position', pos, 3],
    ['uv', uv, 2],
    ['color', rgb, 3],
  ])
    g.setAttribute(k, new T.Float32BufferAttribute(data, size))
  g.setIndex(id)
  g.computeVertexNormals()
  return part(parent, g, mat)
}

// 旧检修灯的磨花凸透镜，灯罩本身遮住侧面的光。微亮材料不直接写进白色通道。
function signal(head, m, oval) {
  const brass = m.claw.clone()
  brass.color.setHex(0x9e8061)
  brass.metalness = 0.59
  brass.roughness = 0.51
  const unit = group(head, 0, -0.038, 0.123)
  unit.rotation.x = 0.12
  const shell = part(unit, new T.CylinderGeometry(0.13, 0.114, 0.147, 88), brass)
  shell.rotation.x = PI / 2
  for (let j = 0; j < 5; j++)
    part(
      unit,
      new T.TorusGeometry(0.113 + 0.005 * cos(j), 0.008, 14, 76),
      j % 2 ? brass : m.hair,
      0,
      0,
      0.047 - 0.023 * j,
    )
  const amber = m.eye.clone()
  amber.color.setHex(0x754823)
  amber.emissive.setHex(0xea7c29)
  amber.emissiveIntensity = 0.48
  amber.roughness = 0.24
  oval(unit, amber, 0, 0, 0.076, 0.103, 0.103, 0.039, 56)
  for (let j = 0; j < 6; j++) {
    const r = 0.024 + j * 0.015
    part(
      unit,
      new T.TorusGeometry(r, 0.0027, 9, 62),
      amber,
      0,
      0,
      0.076 + 0.039 * Math.sqrt(1 - (r / 0.103) ** 2),
    )
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * 0.04,
      dy = Math.sqrt(0.112 ** 2 - x * x)
    pipe(
      unit,
      brass,
      [
        [x, -dy, 0.065],
        [x, -dy * 0.82, 0.112],
        [x, 0, 0.13],
        [x, dy * 0.86, 0.111],
        [x, dy, 0.065],
      ],
      0.0031,
    )
  }
  part(unit, new T.TorusGeometry(0.112, 0.009, 20, 94), brass, 0, 0, 0.081)
  const bulb = new T.PointLight(0xe29a5d, 0.19, 0.57, 2)
  bulb.position.set(0, 0, 0.15)
  unit.add(bulb)
  // 光晕与灯片共用法线，侧看不会越过铁皮灯罩。深度测试保留门框遮挡。
  const fringe = part(
    unit,
    new T.RingGeometry(0.096, 0.144, 88, 6),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying float edge;varying float view;
   void main(){vec4 v=modelViewMatrix*vec4(position,1.);edge=length(position.xy);
    view=max(0.,dot(normalMatrix*normal,normalize(-v.xyz)))/(1.+.15*dot(v.xyz,v.xyz));
    gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying float edge;varying float view;
   void main(){float glow=exp(-abs(edge-.104)*94.)*view;
    gl_FragColor=vec4(1.,.52,.14,.46*glow);}`,
    }),
    0,
    0,
    0.081,
  )
  fringe.renderOrder = 1
  return (t, rush) => {
    const flicker = 0.92 + 0.08 * sin(8 * t) + 0.025 * sin(23 * t)
    amber.emissiveIntensity = (rush ? 0.87 : 0.39) * flicker
    bulb.intensity = (rush ? 0.23 : 0.086) * flicker
  }
}
function seam(parent, m, points, r = 0.004) {
  return pipe(parent, m, points, r, 56)
}
function porcelain(head, m, oval) {
  const porcelain = m.bone.clone()
  porcelain.color.setHex(0xada28e)
  porcelain.vertexColors = true
  porcelain.roughness = 0.33
  const g = new T.SphereGeometry(1, 146, 116),
    p = g.attributes.position,
    colors = []
  for (let j = 0; j < p.count; j++) {
    const x = p.getX(j),
      y = p.getY(j),
      z = p.getZ(j)
    const raised = (a, b, w, h) => ridge(Math.abs(x) - a, w) * ridge(y - b, h)
    const socket = raised(0.378, 0.143, 0.245, 0.126)
    const lip = raised(0, -0.394, 0.245, 0.087)
    const nose = raised(0, 0.023, 0.113, 0.31) + 0.73 * raised(0, -0.133, 0.166, 0.097)
    const mask = Math.max(0, z)
    const grime = 1 - mask * (0.91 * socket + 0.49 * lip + 0.38 * raised(0.378, -0.02, 0.081, 0.26))
    const rouge = mask * raised(0.54, -0.122, 0.27, 0.171)
    colors.push(grime, grime * (1 - 0.41 * rouge), grime * (1 - 0.37 * rouge))
    p.setXYZ(
      j,
      x * 0.127 * (1 + 0.34 * Math.min(y, 0)),
      y * 0.192,
      0.118 * z +
        mask *
          (0.036 * nose +
            0.017 * raised(0.48, 0.318, 0.31, 0.064) -
            0.021 * socket +
            0.012 * raised(0.58, -0.124, 0.29, 0.15) -
            0.009 * lip),
    )
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  part(head, g, porcelain)
  for (const side of [-1, 1]) {
    oval(head, m.pit, side * 0.045, 0.025, 0.102, 0.031, 0.006, 0.005, 32).rotation.z = side * 0.14
    seam(
      head,
      m.hair,
      [
        [side * 0.018, 0.048, 0.121],
        [side * 0.051, 0.064, 0.112],
        [side * 0.082, 0.075, 0.082],
        [side * 0.104, 0.079, 0.052],
      ],
      0.0031,
    )
  }
  oval(head, m.vein, 0, -0.077, 0.105, 0.022, 0.006, 0.005, 32)
  seam(
    head,
    m.claw,
    [
      [0.047, 0.034, 0.108],
      [0.065, 0.081, 0.091],
      [0.06, 0.093, 0.088],
      [0.072, 0.113, 0.071],
      [0.067, 0.129, 0.062],
    ],
    0.00081,
  )
}
// 深凹的上面部埋在浸水的兜帽中。牙颈随颌骨运动，不在空中组成图标。
function grin(head, m, oval, cord) {
  const enamel = m.bone.clone()
  enamel.color.setHex(0xae9e81)
  enamel.roughness = 0.38
  const jaw = group(head, 0, -0.044, 0.066)
  oval(head, m.pit, 0, 0.008, 0.018, 0.139, 0.193, 0.147, 56)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 10; j++) {
      const x = side * (0.095 + 0.006 * j)
      seam(
        head,
        m.hair,
        [
          [x, 0.112, 0.091],
          [x * 1.04, 0.02, 0.134 - 0.004 * j],
          [x * 1.11, -0.073, 0.113 - j * 0.005],
          [x * 1.24, -0.227 - j * 0.012, 0.004],
        ],
        0.0017 + 0.001 * sin(j),
      )
    }
  }
  oval(head, m.pit, 0, -0.035, 0.139, 0.134, 0.08, 0.048, 54)
  oval(jaw, m.hair, 0, -0.058, 0.035, 0.096, 0.057, 0.061, 42)
  for (const side of [-1, 1]) {
    oval(head, m.pit, side * 0.054, 0.059, 0.141, 0.036, 0.019, 0.018, 36)
    oval(head, m.eye, side * 0.052, 0.059, 0.155, 0.014, 0.012, 0.011, 26)
    oval(head, m.bone, side * 0.052, 0.062, 0.165, 0.00172, 0.0014, 0.001, 12)
  }
  for (const row of [0, 1]) {
    const gum = []
    for (let j = -12; j <= 12; j++) {
      const u = j / 12,
        x = 0.127 * u,
        y = (row ? -0.021 : -0.025) + 0.055 * u * u + 0.002 * sin(j * 9),
        z = (row ? 0.124 : 0.19) - 0.078 * u * u
      const hinge = row ? jaw : head,
        s = row ? 1 : -1
      gum.push([x, y, z - 0.006])
      if (j === -9 && row) continue
      const h = 0.016 + 0.006 * sin(j * 2.3) ** 2 + (Math.abs(j) === 6 ? 0.009 : 0)
      cord(
        hinge,
        enamel,
        [
          [x, y, z],
          [x * 0.993, y + s * h * 0.53, z + 0.002],
          [x * 0.978, y + s * h, z + 0.001],
        ],
        [0.0063, 0.0048, 0.0023],
        18,
        17,
      )
    }
    cord(row ? jaw : head, m.gum, gum, [0.005, 0.009, 0.006], 14, 64)
  }
  return (t, rush) => {
    jaw.position.y = -0.044 - (rush ? 0.023 + 0.008 * cos(t * 11) : 0.004 * cos(t * 2.7))
  }
}

function hood(head, cloth, lining, garage) {
  // 从面孔的开口向后脑包覆，边缘只缝一条窄线，避免看起来像圆管。
  const g = new T.PlaneGeometry(1, 1, 128, 64),
    { position: p, uv } = g.attributes
  const edge = [],
    rgb = []
  for (let i = 0; i < p.count; i++) {
    const a = uv.getX(i) * tau,
      v = uv.getY(i),
      f = sin(v * PI)
    const wrinkle =
      0.009 * sin(9 * a + 4 * v) +
      0.006 * cos(14 * a - 5 * v) +
      0.003 * sin(21 * a + 3 * v) +
      0.006 * sin(5 * a)
    const x = (0.14 + wrinkle + 0.069 * f) * sin(a) * (1 - v ** 6)
    const y =
      (0.167 + wrinkle + 0.107 * f) * cos(a) * (1 - v ** 6) -
      0.044 +
      0.076 * v -
      0.066 * (1 - v) * sin(a + 0.4) ** 3
    const z =
      (garage ? 0.112 : 0.135) +
      0.024 * cos(a) -
      0.367 * v +
      0.037 * f +
      0.014 * sin(a * 5 + v * 9) +
      0.023 * sin(a)
    if (i < 129) edge.push([x, y, z])
    const c = (0.65 + wrinkle * 21) * (0.56 + 0.44 * Math.min(1, v * 12))
    rgb.push(c, c, c)
    p.setXYZ(i, x, y, z)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  g.computeVertexNormals()
  const cover = cloth.clone()
  cover.side = T.DoubleSide
  cover.vertexColors = true
  cover.roughnessMap = null
  cover.roughness = 0.88
  part(head, g, cover)
  pipe(head, lining, edge, 0.0058, 133)
}
export function attendant(index, root, m, oval, cord, digits) {
  const garage = index === 3,
    stage = index === 8
  const cloth = m.fur.clone()
  cloth.color.setHex(garage ? 0x827e68 : stage ? 0x693936 : 0x302e2b)
  cloth.roughness = garage ? 0.78 : stage ? 0.94 : 0.85
  const lining = m.hair.clone()
  lining.color.setHex(garage ? 0x514837 : stage ? 0x573831 : 0x2e2c2a)
  const piping = m.bone.clone()
  piping.color.setHex(garage ? 0x9a9474 : stage ? 0xa88959 : 0x403f39)
  const body = group(root, 0, 0.93, 0),
    chest = group(body, 0, 0.36, 0)
  const head = group(chest, 0, stage ? 0.502 : garage ? 0.442 : 0.417, 0.114)
  const hem = group(body),
    legs = [],
    arms = [],
    cords = []
  drape(
    chest,
    cloth,
    [
      [-0.51, 0.19, 0.137],
      [-0.29, 0.177, 0.131],
      [-0.1, 0.194, 0.131],
      [0.122, 0.238, 0.155],
      [0.265, 0.262, 0.142],
      [0.309, 0.15, 0.124],
      [0.341, 0.095, 0.097],
    ],
    { flutes: 10, fold: 0.083, depth: 0.067 },
  )
  drape(
    hem,
    cloth,
    [
      [-(stage ? 0.846 : garage ? 0.535 : 0.387), stage ? 0.406 : 0.31, 0.245, -0.079],
      [-0.21, 0.233, 0.171, -0.04],
      [0.02, 0.196, 0.144],
      [0.113, 0.188, 0.141],
    ],
    {
      flutes: stage ? 23 : 14,
      depth: stage ? 0.143 : 0.088,
      fray: stage ? 0.094 : 0.045,
      trim: stage,
      phase: 2,
      open: 0.055,
    },
  )
  drape(
    chest,
    lining,
    [
      [0.246, 0.223, 0.158],
      [0.288, 0.205, 0.153],
      [0.352, 0.146, 0.124],
      [0.401, 0.14, 0.151, 0.041],
    ],
    { flutes: 10, depth: 0.069, fold: 0.077, trim: stage, res: 64 },
  )
  for (let j = 0; j < 8; j++) {
    const y = 0.24 - j * 0.078
    const x = stage ? 0.115 * Math.min(1, j * 0.5) : 0.022
    oval(chest, piping, x, y, 0.157 - 0.004 * j, 0.009, 0.009, 0.006, 11)
    if (stage)
      seam(
        chest,
        lining,
        [
          [x - 0.043, y, 0.153],
          [x - 0.022, y + 0.007, 0.158],
          [x + 0.008, y, 0.158],
        ],
        0.003,
      )
  }
  if (stage) {
    oval(head, m.hair, 0, 0.027, -0.073, 0.165, 0.218, 0.148, 58)
    oval(head, m.hair, 0.062, 0.218, -0.075, 0.128, 0.111, 0.128, 42)
    porcelain(head, m, oval)
    for (const side of [-1, 1]) {
      const veil = group(head, side * 0.132, 0.141, -0.078)
      drape(
        veil,
        lining,
        [
          [-0.86, 0.058, 0.036, -0.079, 0.026 * side],
          [-0.43, 0.072, 0.052, 0.025, 0.04 * side],
          [-0.16, 0.054, 0.052, 0.096],
          [0.04, 0.024, 0.026, 0.07],
        ],
        { phase: side, fray: 0.099, flutes: 9, depth: 0.17, res: 64 },
      )
    }
    for (let j = 0; j < 4; j++)
      seam(
        chest,
        j % 2 ? lining : piping,
        [
          [-0.178, 0.261 - j * 0.011, 0.12],
          [-0.092, 0.148 - j * 0.014, 0.15],
          [0.054, 0.049 - j * 0.013, 0.162],
          [0.153, -0.041 - j * 0.013, 0.101],
        ],
        0.003,
      )

    for (let j = 0; j < 5; j++) {
      const a = (j - 2) * 0.41
      seam(
        head,
        piping,
        [
          [0.028, 0.13, -0.052],
          [0.071 + 0.12 * sin(a), 0.215, -0.069],
          [0.116 + 0.17 * sin(a), 0.23 + 0.12 * cos(a), -0.121],
        ],
        0.0034,
      )
      oval(head, m.claw, 0.116 + 0.17 * sin(a), 0.23 + 0.12 * cos(a), -0.121, 0.011, 0.021, 0.009, 16)
    }
    for (let j = 0; j < 24; j++) {
      const s = j % 2 ? 1 : -1,
        u = j / 24
      seam(
        head,
        m.hair,
        [
          [s * 0.021, 0.186, -0.017],
          [s * (0.111 + u * 0.037), 0.112, 0.057 - u * 0.093],
          [s * (0.14 + u * 0.018), -0.079, 0.034 - u * 0.156],
          [s * (0.154 + 0.04 * sin(j)), -0.25 - u * 0.33, -0.082 - u * 0.08],
        ],
        0.003 + 0.005 * u,
      )
    }
  } else {
    // 头身前倾，兜帽边缘留下窄小的不规则开口。
    hood(head, cloth, lining, garage)
    if (garage) {
      for (let j = 0; j < 5; j++) {
        const s = j % 2 ? 1 : -1
        const cable = group(chest, s * 0.171, 0.204, -0.058)
        seam(
          cable,
          j % 2 ? lining : m.claw,
          [
            [0, 0, 0],
            [s * 0.129, -0.34, 0.019],
            [s * 0.114, -0.698 - 0.075 * j, 0.105],
            [s * 0.039, -0.762 - 0.075 * j, 0.123],
            [-s * 0.013, -0.636 - 0.069 * j, 0.139],
            [-s * 0.035, -0.246, 0.061],
          ],
          0.008 + 0.001 * j,
        )
        cords.push(cable)
      }
      for (const y of [0.049, 0.084])
        seam(
          chest,
          piping,
          [
            [-0.226, y, 0.062],
            [-0.156, y, 0.135],
            [0, y, 0.169],
            [0.135, y, 0.134],
            [0.229, y, 0.052],
          ],
          0.009,
        )
    }
  }
  const animateFace = garage ? signal(head, m, oval) : stage ? () => {} : grin(head, m, oval, cord)
  for (const side of [-1, 1]) {
    const leg = group(body, 0.11 * side, 0, 0)
    const knee = group(leg, 0, -0.43, 0.013),
      sole = group(knee, 0, -0.42, 0.045)
    legs.push({ leg, knee, side, sole })
    for (const node of [leg, knee])
      drape(
        node,
        lining,
        [
          [-0.436, 0.062, 0.078],
          [-0.394, 0.086, 0.087],
          [-0.342, 0.074, 0.084],
          [-0.194, 0.093, 0.101],
          [0, 0.091, 0.092],
          [0.047, 0.069, 0.067],
        ],
        { flutes: 7, fold: 0.093, phase: side, fray: 0.013, res: 64 },
      )
    oval(knee, lining, 0, -0.426, 0.056, 0.087, 0.076, 0.161, 36)
    const arm = group(chest, 0.234 * side, 0.206, 0)
    const fore = group(arm, 0, -0.391, 0.026)
    const palm = group(fore, 0, stage ? -0.44 : garage ? -0.492 : -0.549, 0.024)
    arms.push({ arm, fore, palm, side })
    // 手腕从布套内部长出，腕骨跟随前臂，手指相对腕骨弯折。
    cord(
      fore,
      lining,
      [
        [0, -0.287, -0.027],
        [0.012 * side, -0.414, -0.015],
        [0, palm.position.y, 0.024],
        [0, palm.position.y - 0.032, 0.033],
      ],
      [0.058, 0.052, 0.034, 0.039],
      19,
      38,
    )
    if (!stage && !garage) {
      arm.scale.x = 0.76
      arm.scale.z = 0.81
      if (side < 0) arm.scale.y = 1.21
      for (let k = 0; k < 3; k++) {
        seam(
          fore,
          m.hair,
          [
            [0.048 * side, -0.18, -0.016],
            [0.071 * side, -0.337, 0.03 * k],
            [0.052 * side, -0.503, 0.041],
            [0.027 * side, -0.601, 0.073],
          ],
          0.006 - 0.001 * k,
        )
      }
    }
    drape(
      arm,
      cloth,
      [
        [-0.423, 0.087, 0.092],
        [-0.322, 0.095, 0.091],
        [-0.103, 0.107, 0.13],
        [0.003, 0.093, 0.101],
        [0.069, 0.042, 0.059],
      ],
      { phase: side, depth: 0.083, flutes: 8, fold: 0.092, res: 75 },
    )
    drape(
      fore,
      cloth,
      [
        [-(stage ? 0.719 : garage ? 0.476 : 0.501), stage ? 0.206 : 0.065, stage ? 0.17 : 0.078, -0.068],
        [-0.328, stage ? 0.132 : 0.084, 0.108, -0.035],
        [-0.204, 0.103, 0.105],
        [0, 0.089, 0.097],
        [0.056, 0.059, 0.06],
      ],
      {
        phase: side,
        depth: 0.084,
        trim: stage,
        fray: stage ? 0.125 : 0.035,
        flutes: stage ? 16 : 9,
        fold: 0.086,
      },
    )
    const hand = digits(
      palm,
      { ...m, skin: stage ? m.ashen : lining, vein: lining, bone: m.claw, ashen: lining },
      side,
    )
    hand.scale.setScalar(stage ? 0.77 : 1.12)
    if (stage) {
      const trim = group(chest, side * 0.125, 0.283, 0.067)
      drape(
        trim,
        lining,
        [
          [-1.48, 0.089, 0.034, -0.143, side * 0.175],
          [-0.646, 0.074, 0.041, 0.11, side * 0.092],
          [-0.38, 0.066, 0.032, 0.089, side * 0.037],
          [0.009, 0.041, 0.038, 0],
        ],
        { trim: 1, flutes: 6, fray: 0.073, depth: 0.114, res: 68 },
      )
      cords.push(trim)
    }
  }
  let turn,
    lag = 0,
    stride = 0
  return {
    head,
    feet: legs.map((l) => l.sole),
    front: garage ? 0.244 : stage ? 0.141 : 0.198,
    update(p, t, dt, a, run) {
      const walking = Math.min(1, run * 2.3)
      const cycle = a * (stage ? 0.81 : garage ? 1.13 : 1)
      stride += (walking - stride) * (1 - Math.exp(-dt * 10))
      const shift = sin(cycle) * stride,
        step = cos(cycle) * stride
      const inhale = sin(t * (garage ? 2.14 : stage ? 1.81 : 2.74))
      const yaw = p.yaw || 0
      if (turn != null && !p.impact)
        lag =
          Math.max(-0.46, Math.min(0.46, lag + Math.atan2(sin(turn - yaw), cos(turn - yaw)))) *
          Math.exp(-dt * 6)
      turn = yaw
      body.position.x = 0.047 * shift + (stage ? -0.026 : 0.019) * inhale
      body.position.y = 0.933 + 0.026 * Math.abs(step) + 0.008 * inhale
      chest.rotation.set(
        (stage ? -0.062 : garage ? 0.283 : 0.304) + run * 0.228 + 0.02 * inhale,
        shift * 0.12,
        garage ? -0.103 : stage ? 0.062 : -0.064 + 0.042 * shift,
        'YXZ',
      )
      chest.scale.z = 1 + 0.036 * inhale
      if (!garage && !stage) {
        chest.rotation.z -= 0.167
        chest.rotation.x += 0.194
        head.position.x = 0.056 * inhale
      }
      hem.rotation.set(-0.113 * run, 0.093 * sin(cycle - 0.4) * stride, 0.025 * inhale)
      head.rotation.set(
        (garage ? 0.123 : stage ? 0.248 : -0.081) - 0.2 * run + 0.056 * sin(t * 1.31),
        lag + 0.196 * sin(t * 0.81) - shift * 0.103,
        stage ? -0.194 + 0.057 * inhale : garage ? 0.214 : -0.086 + 0.052 * cos(t * 1.78),
        'YXZ',
      )
      for (const { leg, knee, side } of legs) {
        // 支撑相略伸膝，摆动相先提膝再向前送脚。
        const swing = Math.max(0, side * shift)
        const flex = 0.097 + swing * 0.644
        leg.rotation.x = side * step * 0.364 - 0.5 * flex
        knee.rotation.x = flex
        leg.position.y = 0.85 * (Math.cos(step * 0.364) - 1) - 0.025 * Math.abs(step)
      }
      for (const { arm, fore, palm, side } of arms) {
        arm.rotation.x =
          -side * step * 0.34 - (stage ? 0.14 : garage ? 0.12 : 0.27) - run * (side > 0 ? 0.53 : 0.214)
        arm.rotation.z = side * ((stage ? 0.346 : garage ? 0.124 : 0.187) + 0.054 * inhale)
        if (garage && side === 1) arm.rotation.x += 0.265
        if (!garage && !stage && side < 0) arm.rotation.z -= 0.116
        if (stage && side > 0) arm.rotation.z += 0.262
        fore.rotation.x = -0.123 - (stage && side < 0 ? 0.838 : side > 0 ? 0.23 : 0.072) - run * 0.162
        fore.rotation.z = stage ? -0.34 * side : 0.09 * side
        if (garage && side === 1) {
          fore.rotation.z = -0.52
          fore.rotation.x -= 0.61
        }
        if (!stage && !garage && side > 0) fore.rotation.x -= 0.41
        palm.rotation.x = 1.12 - 0.24 * run + 0.08 * cos(t * 3)
        palm.rotation.y = side * 0.61
      }
      if (stage && p.intent === 'curtain') {
        head.rotation.x = 0.338 + 0.008 * inhale
        head.rotation.y = -0.217
        head.rotation.z = -0.184
      }
      cords.forEach(
        (piece, j) =>
          (piece.rotation.x = 0.056 * sin(t * 1.68 + j * 0.43) + 0.204 * run * sin(cycle - 0.36 - j * 0.21)),
      )
      animateFace(t, p.intent === 'rush' || p.intent === 'chase' || p.impact)
    },
  }
}
