import * as T from './vendor/three.module.min.js'
import { print } from './imprints.js'
import { finishPart } from './stock.js'

const black = 0x21231f,
  iron = 0x4c5049,
  alloy = 0x858578,
  ivory = 0xf3dfb6
const pi = Math.PI
const spool = new T.CylinderGeometry(0.5, 0.5, 1, 40)
const ring = new T.TorusGeometry(0.5, 0.045, 6, 36)
const roundPlate = new T.CircleGeometry(0.5, 48)

function tube(t, points, r, color, steps = 16) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const geo = new T.TubeGeometry(curve, steps, r, 7, false)
  t.mesh(geo, 0, 0, 0, 1, 1, 1, color)
  geo.dispose()
}

function meter(t, x, y, face, angle) {
  const { box, cyl } = t
  box(x, y, 0.734, 0.253, 0.253, 0.069, black)
  box(x, y, 0.768, 0.233, 0.233, 0.015, 0x453a29)
  print(t, face, x, y, 0.777, 0.214, 0.214)
  const a = y - 0.041
  box(x - 0.036 * Math.sin(angle), a + 0.036 * Math.cos(angle), 0.78, 0.003, 0.128, 0.003, black, 0, angle)
  cyl(x, a, 0.782, 0.021, 0.007, 0.021, black, 0, 0, pi / 2)
  box(x, y - 0.093, 0.786, 0.034, 0.014, 0.012, 0x453a29)
}
export function switchboard(t, random, i, j) {
  const { box, cyl } = t
  const paint = [0x455751, 0x59615b, 0x677269, 0x4a5456][(i * 11 + j) % 4]
  for (let k = -1; k <= 1; k++) {
    const x = k * 0.786
    const v = random(i + k, j, 66)
    box(x, 1.199, 0.677, 0.763, 2.27, 0.079, paint)
    box(x, 1.792, 0.721, 0.712, 0.591, 0.013, 0x36443e)
    for (const s of [-1, 1]) {
      meter(t, x + s * 0.164, 1.87, s === 1 ? 0 : 1, (v - 0.63) * 1.34 * s)
      for (const y of [0.36, 1.264, 2.01]) {
        cyl(x + s * 0.339, y, 0.725, 0.021, 0.013, 0.021, alloy, 0, 0, pi / 2)
      }
      cyl(x + s * 0.235, 1.608, 0.741, 0.078, 0.049, 0.078, black, 0, 0, pi / 2, 'machined')
      const on = v > 0.67 && s === -1
      cyl(
        x + s * 0.235,
        1.608,
        0.768,
        0.049,
        0.034,
        0.049,
        on ? 0xffb45c : s === 1 ? 0x872c20 : 0x204436,
        0,
        0,
        pi / 2,
        on || 'bakelite',
      )
    }
    print(t, 2, x, 2.201, 0.722, 0.291, 0.136)
    box(x, 1.402, 0.723, 0.749, 0.017, 0.016, black)
    for (let n = 0; n < 9; n++) {
      box(x, 0.259 + n * 0.037, 0.722, 0.532, 0.017, 0.021, black)
      box(x, 0.271 + n * 0.037, 0.736, 0.538, 0.012, 0.032, iron, 0, 0, -0.38)
    }
    for (let j = 0; j < 3; j++) {
      const dx = x + (j - 1) * 0.166
      cyl(dx, 1.235, 0.735, 0.119, 0.042, 0.119, black, 0, 0, pi / 2, 'bakelite')
      box(
        dx,
        1.235,
        0.77,
        0.034,
        0.102,
        0.048,
        j === 2 ? 0x913e2e : 0x292a27,
        0,
        v > 0.61 && j === 2 ? 1.06 : -0.54,
        0,
        'bakelite',
      )
      box(dx, 1.332, 0.732, 0.117, 0.04, 0.011, 0xaba284)
    }
    box(x, 0.877, 0.72, 0.409, 0.257, 0.021, 0x222620)
    for (let n = 0; n < 5; n++) {
      const dx = x + (n - 2) * 0.071
      box(dx, 0.873, 0.745, 0.048, 0.18, 0.041, 0x968d77)
      box(dx, 0.865 + (v > 0.827 && n === 2 ? -0.031 : 0.034), 0.783, 0.054, 0.041, 0.05, 0x2a2b24)
    }
    for (const sign of [-1, 1]) cyl(x + 0.31, 1 + sign * 0.098, 0.762, 0.032, 0.072, 0.032, alloy, 0, 0, pi / 2)
    cyl(x + 0.31, 1, 0.797, 0.033, 0.236, 0.033, 0x413431)
    if (v < 0.267)
      for (let m = 0; m < 3; m++) {
        const a = x - 0.147 + m * 0.043
        tube(
          t,
          [
            [a, 0.815, 0.757],
            [a - 0.039, 0.736, 0.789],
            [a - 0.046, 0.61 + 0.03 * m, 0.772],
            [a + 0.13, 0.712, 0.792],
            [a + 0.102, 0.838, 0.762],
          ],
          0.006,
          [0x7e2920, black, 0xa57f32][m],
        )
      }
  }
}

// 防锈漆薄钢板抽屉。把手两头折回柜门，卡框里间或缺签。
export function drawers(t, random, i, j, side) {
  const { box, cyl } = t
  const paint = [0x6b6e65, 0x766f5c, 0x797e76, 0x807961][(i + j * 2 + side + 4) % 4]
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 0.788
    for (let row = 0; row < 6; row++) {
      const v = random(i + k, j + row, side + 36)
      const y = 0.259 + row * 0.367
      const z = 0.723 + 0.018 * v
      box(x, y, z, 0.769, 0.351, 0.052, v < 0.08 ? 0x6a5949 : paint)
      box(x, y + 0.16, z + 0.026, 0.742, 0.007, 0.014, 0x918975)
      box(x, y + 0.057, z + 0.032, 0.209, 0.112, 0.015, 0x665637)
      if (v > 0.115) print(t, 4 + Math.floor(v * 4), x, y + 0.057, z + 0.041, 0.183, 0.084)
      for (const d of [-1, 1])
        cyl(x + 0.103 * d, y - 0.068, z + 0.049, 0.024, 0.05, 0.024, 0x696761, 0, 0, pi / 2)
      cyl(x, y - 0.068, z + 0.073, 0.025, 0.225, 0.025, 0x928875, 0, pi / 2)
    }
  }
}

export function reservoir(t, i, j, h, seed) {
  const { mesh, cyl, box } = t
  const shell = 0x4e625b
  const y = h * 0.446
  const barrel = new T.LatheGeometry(
    [
      [0.49, 0],
      [0.78, 0.055],
      [0.954, 0.159],
      [1.045, 0.353],
      [1.05, 0.414],
      [1.05, y * 2 - 0.389],
      [1.014, y * 2 - 0.206],
      [0.896, y * 2 - 0.099],
      [0.65, y * 2 - 0.02],
      [0.261, y * 2 + 0.058],
      [0.0, y * 2 + 0.058],
    ].map((p) => new T.Vector2(...p)),
    48,
  )
  mesh(barrel, 0, 0.148, 0, 1, 1, 1, shell)
  barrel.dispose()
  for (const a of [-1, 1])
    for (const c of [-1, 1]) {
      box(a * 0.586, 0.186, c * 0.578, 0.16, 0.371, 0.161, iron)
      box(a * 0.586, 0.026, c * 0.578, 0.25, 0.052, 0.249, 0x3d382e)
    }
  for (let n = 0; n < 3; n++) {
    const band = 0.515 + n * (y - 0.335)
    mesh(spool, 0, band, 0, 2.135, 0.049, 2.135, alloy)
    mesh(spool, 0, band - 0.034, 0, 2.114, 0.018, 2.114, 0x403b36)
  }
  cyl(0, 2 * y + 0.32, 0, 0.331, 0.31, 0.331, iron)
  for (const s of [-1, 1]) {
    const a = s * 0.645
    tube(
      t,
      [
        [a, 0.746, 0.798],
        [a, 0.746, 0.893],
        [a, 0.882, 0.935],
        [a, 2.07, 0.934],
        [a, 2.15, 0.887],
        [a, 2.15, 0.761],
      ],
      0.036,
      0x816044,
    )
    for (let k = 0; k < 4; k++) cyl(a, 0.859 + k * 0.389, 0.936, 0.103, 0.045, 0.103, iron)
  }
  const gauge = 1.64
  mesh(spool, 0, gauge, 1.07, 0.337, 0.137, 0.337, black, 0, 0, pi / 2)
  mesh(roundPlate, 0, gauge, 1.14, 0.301, 0.301, 1, 0xffffff, 0, 0, 0, { print: 3 })
  mesh(ring, 0, gauge, 1.14, 0.308, 0.308, 0.308, 0x9b8964)
  const a = seed * 3.74 - 1.76
  box(-Math.sin(a) * 0.044, gauge + Math.cos(a) * 0.044, 1.145, 0.005, 0.143, 0.005, 0x7e1d16, 0, a)
  cyl(0, gauge, 1.149, 0.023, 0.009, 0.023, black, 0, 0, pi / 2)
  box(0, 1.189, 1.038, 0.386, 0.23, 0.041, iron)
  print(t, (i + j) % 2 ? 12 : 14, 0, 1.189, 1.061, 0.36, 0.204)
}

// 织物的垂边按弧长展开，拐弯后褶皱逐渐放大。顶面与裙边共用顶点，侧光下不会断缝。
function linen(t, seed, hotel) {
  const blanket = new T.PlaneGeometry(1, 1, 48, 40)
  const { position, uv } = blanket.attributes
  for (let i = 0; i < position.count; i++) {
    const u = 2 * uv.getX(i) - 1,
      v = uv.getY(i)
    const s = Math.sign(u),
      l = Math.abs(u)
    const z = 0.944 - v * (1.42 + 0.13 * seed) + v ** 5 * (0.039 * Math.sin(5 * u + seed * 11) - 0.062 * u)
    const crease =
      0.64 * Math.sin(z * 17 + u * 6) +
      0.21 * Math.sin(z * 27 - u * 19 + seed) +
      0.15 * Math.sin(z * 48 - u * 7)
    const fold = Math.max(0, (l - 0.706) / 0.294)
    const bend = Math.min(1, fold * 3.35) * 1.571
    const width = 0.498 * Math.min(1, l / 0.706) + 0.061 * Math.sin(bend)
    const x = s * (width + fold * (0.015 + 0.031 * crease))
    const tuck = 0.013 * Math.sin(u * 8 + v * 3 + seed * 15)
    const corner = 0.18 + 0.125 * seed + 0.07 * s + 0.031 * Math.sin(v * 10)
    const y =
      0.888 +
      tuck +
      0.013 * crease +
      0.047 * Math.exp(-((v - 0.963) ** 2) * 1355) -
      0.061 * (1 - Math.cos(bend)) -
      Math.max(0, fold - 0.298) * corner
    position.setXYZ(i, x, y, z)
  }
  blanket.computeVertexNormals()
  const col = hotel ? [0x925640, 0x775c4a, 0x756152] : [0x617873, 0x879185, 0x567270]
  t.mesh(blanket, 0, 0, 0, 1, 1, 1, col[Math.floor(seed * 3)], 0, 0, 0, 'weave')
  const reverse = blanket.clone()
  const indices = reverse.index.array
  for (let j = 0; j < indices.length; j += 3) [indices[j], indices[j + 2]] = [indices[j + 2], indices[j]]
  reverse.computeVertexNormals()
  t.mesh(reverse, 0, 0, 0, 1, 1, 1, 0x564f43, 0, 0, 0, 'weave')
  blanket.dispose()
  reverse.dispose()
}
export function cot(t, hotel, seed) {
  const { box, round, mesh, cyl } = t
  const wood = finishPart(box, 'timber')
  const frame = hotel ? wood : box
  const finish = hotel ? 0x764827 : 0x888e83
  for (const s of [-1, 1]) {
    frame(s * 0.485, 0.618, 0, 0.056, 0.102, 2.024, finish)
    frame(0, 0.623, s * 0.98, 1.006, 0.083, 0.07, finish)
    for (const a of [-1, 1]) {
      const x = a * 0.489,
        z = s * 0.988
      if (hotel) {
        wood(x, 0.591, z, 0.107, 1.17, 0.106, 0x5a3b26)
        cyl(x, 1.156, z, 0.134, 0.072, 0.134, 0x96734a)
      } else {
        // 脚轮的两片叉架抱住轮毂。轮胎最低点落在地面。
        cyl(x, 0.436, z, 0.051, 0.564, 0.051, 0x80857f)
        cyl(x, 0.185, z, 0.078, 0.069, 0.078, 0x403d35)
        cyl(x, 0.08, z, 0.16, 0.05, 0.16, black, 0, pi / 2)
        cyl(x, 0.08, z, 0.091, 0.065, 0.091, alloy, 0, pi / 2)
        for (const c of [-1, 1]) box(x + c * 0.035, 0.118, z, 0.013, 0.116, 0.038, iron, 0, 0, 0.15)
      }
    }
    if (hotel) {
      const top = s > 0 ? 0.915 : 1.21
      wood(0, top, s * 1.013, 1.134, 0.092, 0.113, 0x634025)
      wood(0, (0.647 + top) * 0.5, s * 1.017, 0.991, top - 0.647, 0.049, 0x8c5d36)
      if (s < 0)
        for (const m of [-1, 1]) round(0.212 * m, 0.997, -0.976, 0.392, 0.292, 0.072, 0x643929, 0, 0, 0, 'hide')
    } else {
      const z = s * 1.026,
        h = s > 0 ? 1.114 : 1.301
      tube(
        t,
        [
          [-0.49, 0.622, z],
          [-0.49, h - 0.123, z],
          [-0.462, h - 0.029, z],
          [-0.367, h, z],
          [0.367, h, z],
          [0.462, h - 0.029, z],
          [0.49, h - 0.123, z],
          [0.49, 0.622, z],
        ],
        0.024,
        0x9da293,
        32,
      )
      for (let m = -3; m <= 3; m++) cyl(m * 0.121, (h + 0.665) * 0.5, z, 0.025, h - 0.665, 0.025, 0x979b90)
      cyl(0, 0.727, z, 0.036, 0.965, 0.036, iron, 0, pi / 2)
      if (s === 1) {
        box(0.101, 0.914, 1.061, 0.258, 0.334, 0.021, 0x6b4c2b, 0, -0.05)
        print(t, 13, 0.101, 0.91, 1.073, 0.224, 0.287, 0, 0, -0.05)
        box(0.101, 1.065, 1.082, 0.109, 0.042, 0.023, alloy, 0, -0.05)
        for (const c of [-1, 1])
          mesh(ring, 0.101 + c * 0.078, 1.108, 1.05, 0.092, 0.101, 0.097, 0x706c5c, pi / 2)
      }
    }
  }
  round(0, 0.764, 0, 1.078, 0.198, 1.984, 0xb9b19a, 0, 0, 0, 'weave')
  // 枕芯在中间被压瘪，四角比侧缝略高。
  const pillow = new T.SphereGeometry(1, 34, 20)
  const { position } = pillow.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    const soften = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.499)
    position.setXYZ(
      i,
      0.412 * soften(x),
      0.098 * soften(y) +
        0.016 * (x * x + z * z) -
        0.042 * Math.exp(-7 * (x * x + z * z)) +
        0.005 * Math.sin(18 * x + z * 6),
      0.209 * soften(z),
    )
  }
  pillow.computeVertexNormals()
  mesh(pillow, (seed - 0.5) * 0.14, 0.971, -0.747, 1, 1, 1, ivory, 0.18 * (seed - 0.5), 0, -0.138, 'weave')
  pillow.dispose()
  linen(t, seed, hotel)
}
