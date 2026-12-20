import * as T from './vendor/three.module.min.js'
import { center } from './levels.js'

const { sin, cos, PI } = Math
const turn = 2 * PI
const ring = new T.TorusGeometry(0.5, 0.052, 8, 44)
const thread = (tools, points, radius, color, finish = false) => {
  const path = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
  const wire = new T.TubeGeometry(path, 2 * points.length, radius, 7, false)
  tools.mesh(wire, 0, 0, 0, 1, 1, 1, color, 0, 0, 0, finish)
  wire.dispose()
}

// 把折角卷向纸面上方。局部坐标的 z 是抬起量，落地时沿 x 轴旋转九十度。
function crease(id) {
  const g = new T.PlaneGeometry(1, 1, 14, 12)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    const curl = Math.max(0, (id % 2 ? -x : x) + (id > 2 ? -y : y) * 0.7 - 0.48)
    const wave = 0.0015 * (1 + sin(x * 11 + 5 * y + id)) * (1 + y)
    const nick = (i * 7 + id * 11) % 17 === 0 ? 0.042 : 0.004
    p.setXYZ(i, x * (1 - curl * curl * 0.63), y * (1 - nick), wave + curl * curl * 0.271)
  }
  g.computeVertexNormals()
  return g
}
const flanges = [0.145, 0.104].map((radius) => {
  const plate = new T.Shape()
  plate.absarc(0, 0, radius, 0, turn, false)
  for (let i = -1; i < 8; i++) {
    const hole = new T.Path(),
      a = (i * turn) / 8
    hole.absarc(
      i < 0 ? 0 : radius * 0.819 * cos(a),
      i < 0 ? 0 : radius * 0.819 * sin(a),
      i < 0 ? radius * 0.61 : 0.009,
      0,
      turn,
      true,
    )
    plate.holes.push(hole)
  }
  return new T.ExtrudeGeometry(plate, {
    depth: 0.018,
    curveSegments: 12,
    bevelThickness: 0.001,
    bevelSize: 0.001,
    bevelSegments: 1,
  })
})
const pages = Array.from({ length: 6 }, (_, i) => crease(i))

// 入口的物件在通道侧面。其余各处按地图格固定生成，分块重载不改变位置。
const sites = [
  [9, 12, 1.01, -0.41],
  [9, 10, -1.03, -0.45],
  null,
  [11, 13, -1.01, -0.71],
  [10, 13, 0.99, -0.62],
  [11, 13, -0.84, -0.4],
  [1, 14, -0.78, -0.37],
  [11, 13, -0.92, -0.76],
  [11, 21, 0.85, -0.59],
  [11, 15, 0.89, -0.34],
]
export function remnantSite(map, i, j, roll) {
  const site = sites[map.idx]
  if (!site || map.at(i, j) !== '.') return
  if (i === site[0] && j === site[1]) return site.slice(2)
  if (roll < 0.96 || !map.blank(i, j) || map.roomAt(i, j)) return
  if (map.at(i + 1, j) === '#') return [0.81, 0.12]
  if (map.at(i - 1, j) === '#') return [-0.81, -0.16]
  if (map.at(i, j - 1) === '#') return [-0.09, -0.81]
  if (map.at(i, j + 1) === '#') return [0.24, 0.81]
}

export function remnants(t, idx, seed) {
  let state = Math.round(seed * 1e7) + 1
  const next = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const paper = (id, x, z, a, w = 0.21, h = 0.287, base = 0.003, color = 0xffffff) =>
    t.mesh(pages[Math.floor(next() * 6)], x, base, z, w, h, 1, color, a, 0, -PI / 2, { print: id })
  if (idx === 0 || idx === 5 || idx === 4) {
    const id = idx === 4 ? 13 : idx === 5 ? 10 : 16
    // 回形夹、松开的档案封皮和压在其下的复写联。
    t.box(0, 0.004, 0, 0.256, 0.007, 0.335, idx === 4 ? 0x486566 : 0x805835, 0, 0, 0, 'card')
    paper(id, 0.006, 0, -0.055, 0.228, 0.309, 0.008)
    t.box(0.014, 0.017, -0.145, 0.099, 0.012, 0.029, 0x767773)
    t.box(0.014, 0.024, -0.146, 0.068, 0.007, 0.017, 0x36332c)
    paper(idx === 0 ? 17 : id, -0.247, 0.141, 0.63, 0.213, 0.29, 0.003, 0xc7c1ae)
    if (idx === 0) t.mesh(pages[1], 0.226, 0.002, -0.19, 0.185, 0.263, 1, 0xb7a882, -0.36, 0, -PI / 2, 'card')
    else paper(id, 0.226, -0.19, -0.36, 0.185, 0.263, 0.002, idx === 5 ? 0x685444 : 0xd6c7af)
    if (idx === 4) {
      thread(
        t,
        [
          [0.18, 0.009, 0.15],
          [0.4, 0.008, 0.25],
          [0.417, 0.007, 0.44],
          [0.252, 0.009, 0.53],
          [0.04, 0.01, 0.428],
          [-0.15, 0.012, 0.55],
        ],
        0.005,
        0x98978a,
      )
      t.cyl(-0.158, 0.012, 0.55, 0.021, 0.09, 0.021, 0x517672, 0, PI / 2)
    } else {
      t.cyl(0.21, 0.008, 0.274, 0.013, 0.164, 0.013, 0x39271c, 0.34, PI / 2)
      t.cyl(0.281, 0.008, 0.249, 0.015, 0.025, 0.015, 0x987541, 0.34, PI / 2)
    }
  } else if (idx === 1 || idx === 9) {
    // 剪断的外皮、盘线和不同长度的铜芯。
    const pts = []
    for (let i = 0; i <= 92; i++) {
      const u = i / 92,
        a = u * turn * 3.26,
        r = 0.127 + 0.058 * u + 0.307 * u ** 12
      pts.push([r * cos(a), 0.013 + 0.016 * sin(a * 0.54) ** 2, r * sin(a) * 0.84])
    }
    thread(t, pts, 0.011, idx === 1 ? 0x352a21 : 0x171514)
    const [x, , z] = pts.at(-1)
    for (const side of [-1, 1])
      thread(
        t,
        [
          [x, 0.018, z],
          [x + side * 0.038, 0.01, z + 0.045],
          [x + side * 0.065, 0.007, z + 0.13],
        ],
        0.004,
        0x986145,
      )
    paper(5, -0.264, -0.222, -0.3, 0.158, 0.207)
  } else if (idx === 6 || idx === 3) {
    // 旧法兰或轮毂垫圈，孔沿与螺栓分离。
    const disk = idx === 6 ? flanges[0] : flanges[1]
    t.mesh(disk, 0, 0.002, 0, 1, 1, 1, 0x714633, 0, 0, -PI / 2)

    for (let i = 0; i < 4; i++) {
      const a = next() * turn,
        r = 0.236 + next() * 0.174,
        x = r * cos(a),
        z = r * sin(a)
      t.cyl(x, 0.016, z, 0.032, 0.02, 0.032, 0x5b4636, 0, PI / 2)
      t.cyl(x + 0.038, 0.014, z, 0.017, 0.061, 0.017, 0x635950, 0, PI / 2)
    }
    if (idx === 3) paper(9, 0.164, 0.347, 0.35, 0.14, 0.083)
    else t.mesh(ring, -0.2, 0.014, -0.156, 0.194, 0.194, 0.194, 0x2b211a, 0, 0, -PI / 2)
  } else if (idx === 7) {
    paper(18, 0, 0, -0.14, 0.167, 0.224)
    t.box(-0.21, 0.013, 0.051, 0.125, 0.026, 0.084, 0x543429, 0.37, 0, 0, 'hide')
    t.box(-0.21, 0.027, 0.051, 0.12, 0.003, 0.079, 0xa78757, 0.37, 0, 0, 'card')
    thread(
      t,
      [
        [-0.25, 0.03, 0.033],
        [-0.36, 0.012, 0.038],
        [-0.38, 0.005, -0.026],
        [-0.33, 0.004, -0.079],
      ],
      0.0035,
      0x513b29,
    )
  } else if (idx === 8) {
    for (let n = 0; n < 7; n++)
      paper(
        19,
        (next() - 0.5) * 0.69,
        (next() - 0.5) * 0.58,
        next() * turn,
        0.117,
        0.053,
        0.003 + 0.0007 * n,
        n % 3 ? 0xb76c52 : 0xe2bf95,
      )
  }
}

// 褪色救生圈挂在双鲤壁画左下方的柱上。弧段包布、卡箍及穿绳与镜面共用几何。
export function corkBuoy(b) {
  const x = center(11),
    z = center(17) + 0.695,
    y = 1.13
  b.box(x, y + 0.33, z - 0.088, 0.087, 0.192, 0.024, 0x3a3429)
  b.box(x, y + 0.399, z, 0.044, 0.031, 0.201, 0x564939)
  b.box(x, y + 0.344, z + 0.086, 0.044, 0.122, 0.026, 0x725a3e)
  const core = new T.TorusGeometry(0.296, 0.076, 22, 100)
  b.mesh(core, x, y, z, 1, 1, 0.89, 0xa44829, 0, 0, 0, 'weave')
  core.dispose()
  for (let k = 0; k < 4; k++) {
    const a = (turn * k) / 4 + 0.44
    const wrap = new T.TorusGeometry(0.296, 0.078, 20, 14, 0.359)
    b.mesh(wrap, x, y, z, 1, 1, 0.89, 0xddd2ae, 0, a, 0, 'weave')
    wrap.dispose()
    for (const edge of [a + 0.012, a + 0.347]) {
      const hem = new T.TorusGeometry(0.296, 0.079, 18, 2, 0.012)
      b.mesh(hem, x, y, z, 1, 1, 0.89, 0x826746, 0, edge, 0, 'weave')
      hem.dispose()
    }
    const knot = a + 0.18
    for (let j = -2; j <= 2; j++) {
      const along = knot + j * 0.014
      b.mesh(
        ring,
        x + cos(along) * 0.367,
        y + sin(along) * 0.367,
        z + 0.04,
        0.027,
        0.027,
        0.027,
        0x685b46,
        0,
        along,
        PI / 2,
        'weave',
      )
    }
    const pts = []
    for (let n = 0; n <= 24; n++) {
      const u = n / 24,
        theta = a + 0.18 + (u * PI) / 2,
        r = 0.366 + 0.066 * sin(PI * u)
      pts.push([x + cos(theta) * r, y + sin(theta) * r - 0.029 * sin(PI * u), z + 0.04])
    }
    thread(b, pts, 0.008, 0x867954, 'weave')
  }
  thread(
    b,
    [
      [x - 0.392, y - 0.14, z + 0.041],
      [x - 0.327, 0.686, z + 0.044],
      [x - 0.372, 0.267, z + 0.064],
      [x - 0.324, -0.028, z + 0.153],
    ],
    0.009,
    0x71664b,
    'weave',
  )
}
