import { random } from './surfaces.js'

const pi = Math.PI
const brass = 0xa57b44
const steel = 0x59615c
const cartons = [0xac956e, 0xb7a48a, 0x94846d, 0xb09d7b, 0x917954, 0x837e6b, 0xc3b99d]

function front(map, i, j) {
  return map.at(i, j + 1) === '#' || (map.at(i, j - 1) !== '#' && random(i, j, 10) > 0.6) ? -1 : 1
}

export function looseFiles({ box }, i, j, idx, map, kind) {
  if (kind === 'parcel' || idx === 7) return
  const sign = front(map, i, j)
  const u = random(i, j, 5)
  const x = (kind === 'recorder' ? -0.43 : kind === 'desk' ? 0.51 : 0) * sign
  const z = sign * (0.17 + u * 0.092)
  const r = random(i, j, 52) * 0.42 - 0.25
  box(x, 0.799, z, 0.267, 0.019, 0.354, u > 0.5 ? 0x383e38 : 0x7f513e, r)
  for (let k = 0; k <= 2; k++) {
    const a = r + random(i, k, j) * 0.31 - 0.147
    box(x + 0.014 * k, 0.811 + 0.002 * k, z, 0.215, 0.003, 0.294, k === 2 ? 0xe2d7b9 : 0xc9bfaa, a)
  }
  for (let k = 0; k < 5; k++) {
    box(x + 0.02, 0.817, z + sign * (0.023 * k - 0.086), k === 0 ? 0.123 : 0.16, 0.001, 0.005, 0x79746a, r)
  }
}

export function filingCabinet({ box }, i, j, idx, map) {
  // 两面开敞的角钢架。一只抽到一半的文件箱占用带金属滑轨的第三层。
  const fire = idx === 5 && map.district(i, j)?.no >= 1
  const f = front(map, i, j)
  for (const s of [-1, 1]) {
    for (const v of [-1, 1]) {
      box(s * 1.18, 1.169, v * 0.574, 0.058, 2.338, 0.057, steel)
      box(s * 1.15, 1.169, v * 0.602, 0.115, 2.338, 0.018, 0x83817a)
    }
    box(s * 1.17, 1.144, 0, 0.023, 0.043, 2.49, 0x353638, 0, 0, s * 1.098)
  }
  for (let row = 0; row < 6; row++) {
    const y = 0.047 + row * 0.45
    box(0, y, 0, 2.39, 0.036, 1.18, 0x484b47)
    for (const v of [-1, 1]) box(0, y - 0.014, v * 0.603, 2.37, 0.054, 0.017, 0x83847e)
    if (row === 5) break
    for (let k = 0; k < 3; k++) {
      const seed = k + row * 7
      const u = random(i + seed, j, 9)
      if (u < 0.098) continue
      const x = (k - 1) * 0.762 * f
      const t = fire && u < 0.61
      if (k === 2 && row === 3 && idx === 5 && random(i, j, 61) < 0.216) continue
      const d = 0.042 * (random(i + seed, j, 12) - 0.5)
      const base = y + 0.018
      const col = t ? 0x453931 : cartons[Math.floor(u * cartons.length)]
      if ((k === 1 || row === 1) && u > 0.713) {
        const count = 4 + Math.floor(random(i, j, seed) * 3)
        for (let ix = 0; ix < count; ix++) {
          const cover = t ? 0x453b39 : cartons[(ix + seed) % cartons.length]
          const py = base + 0.026 + ix * 0.051
          box(x, py, d, 0.576, 0.046, 0.91, 0xc4baa7)
          box(x - 0.011 * ix, py + 0.023, d, 0.603, 0.009, 0.962, cover, 0.015 * (ix - 2))
        }
        continue
      }
      box(x, base + 0.166, d, 0.695, 0.331, 1.024, col)
      box(x, base + 0.34, d, 0.729, 0.07, 1.057, t ? 0x5c5042 : 0xbda786)
      for (const side of [-1, 1]) {
        box(x, base + 0.222, d + side * 0.514, 0.168, 0.041, 0.009, 0x252421)
        box(x, base + 0.11, d + side * 0.516, 0.248, 0.099, 0.012, t ? 0x887867 : 0xd6ccae)
        if (u > 0.58) box(x, base + 0.109, d + side * 0.524, 0.177, 0.019, 0.006, 0x756b58)
      }
    }
  }
}
export function hotelLamp({ cyl }, h, l, glows) {
  const { x, z, off } = l
  const chandelier = !off && l.i % 2 !== 0 && (l.i * 5 + l.j) % 3 !== 1
  cyl(0, h - 0.041, 0, 0.381, 0.082, 0.381, 0x654a35)
  cyl(0, h - 0.085, 0, 0.301, 0.027, 0.301, brass)
  if (!chandelier) {
    cyl(0, h - 0.173, 0, 0.233, 0.155, 0.233, off ? 0x685944 : 0xffd991, 0, 0, 0, !off)
    cyl(0, h - 0.252, 0, 0.155, 0.025, 0.155, brass)
    cyl(0, h - 0.283, 0, 0.063, 0.055, 0.063, 0x5b452e)
  }
  if (!off)
    glows.push([
      x,
      h - (chandelier ? 0.627 : 0.229),
      z,
      0xffb96a,
      chandelier ? 1.879 : 1.25,
      chandelier ? 0.326 : 0.21,
    ])
}

const pitch = 2.6
const iron = 0x353535
const bronze = 0x81563b
const brassTrim = 0xbb9659
const pale = 0xabb3a8
const dark = 0x131719
const coal = 0x040708

// 辅助细节均只占用墙边。材质和法线通过静态批次传到与建筑相同的灯光着色器。
export function bookcase({ box }, i, j, map) {
  const sign = front(map, i, j)
  const shelf = [0.108, 0.392, 0.672, 0.96, 1.277, 1.663]
  const jackets = [0x74282c, 0x5e643d, 0x413936, 0x584135, 0x3d4c48, 0x885646]
  for (let row = 0; row < shelf.length; row++) {
    const height = shelf[row] * 1.22
    const gap = ((shelf[row + 1] || 2.04) - shelf[row]) * 1.22
    const cnt = 4 + Math.floor(random(i, j, row) * 8)
    const side = (i + j + row) % 2 ? 1 : -1
    const accent = Math.floor(random(i, j, row + 6) * 6)
    let offset = -0.689
    for (let n = 0; n < cnt; n++) {
      const u = random(i + n, j + row, 41)
      const h = gap * (0.45 + 0.36 * u),
        w = 0.049 + 0.045 * random(i - n, j + row, 11)
      const x = side * (offset + w * 0.5)
      const lean = n === cnt - 1 ? -0.216 * side : 0
      const z = sign * (0.078 + 0.012 * u)
      box(x, height + h / 2, z, w - 0.002, h, 0.336, jackets[u < 0.51 ? accent : n % 6], 0, lean)
      if (n < cnt - 1) box(x, height + 0.72 * h, z + sign * 0.168, w - 0.005, 0.01, 0.006, brassTrim)
      offset += w
    }
    if (row % 3 === 0)
      for (let n = 0; n < 3; n++) {
        box(
          0.503 * side,
          height + n * 0.057 + 0.028,
          0,
          0.31,
          0.054,
          0.409,
          n === 2 ? 0x73362b : 0xd4c4a8,
          random(i + n, j) * 0.09,
        )
      }
  }
}

function wardrobe({ box, cyl }, hospital, flip, busy) {
  const w = hospital ? 1.235 : 1.064,
    door = hospital ? (busy ? 0x739392 : 0x9ba59e) : 0x533126
  const trim = hospital ? 0x435755 : 0x352219
  const handle = hospital ? 0x899a95 : brassTrim
  box(0, 1.137, 0.041, w + 0.151, 2.274, 0.082, trim)
  box(0, 1.11, 0.077, w + 0.028, 2.22, 0.022, dark)
  box(0, 1.116, 0.094, w - 0.007, 2.185, 0.033, door)
  for (const s of [-1, 1]) {
    box(s * (w / 2 + 0.046), 1.14, 0.086, 0.078, 2.28, 0.091, trim)
    box(s * (w / 2 + 0.075), 1.14, 0.133, 0.012, 2.28, 0.013, hospital ? steel : brass)
    if (hospital) {
      box(s * (w * 0.5 + 0.09), 1.07, 0.075, 0.02, 0.176, 0.124, 0x394f53)
      box(s * 0.376, 0.176, 0.117, 0.417, 0.186, 0.018, steel)
    }
  }
  if (hospital) {
    const x = -0.188 * flip
    box(x, 1.61, 0.121, 0.376, 0.682, 0.023, trim)
    box(x, 1.61, 0.135, 0.329, 0.626, 0.015, busy ? 0x27302e : 0x475451)
    for (let k = 0; k < 9; k++) box(x, 1.35 + k * 0.065, 0.144, 0.32, 0.012, 0.006, busy ? 0x313d3c : 0x607170)
    box(0, 0.8, 0.125, w - 0.047, 0.085, 0.045, 0x42575a)
    box(0, 2.408, 0.072, 0.21, 0.057, 0.144, 0x3d4141)
    box(0, 2.423, 0.081, 0.167, 0.061, 0.132, busy ? 0xd37b42 : 0x69746d, 0, 0, 0, busy)
  } else {
    for (const [y, h] of [
      [0.539, 0.684],
      [1.567, 0.93],
    ]) {
      box(0, y, 0.114, w - 0.21, h, 0.049, 0x38201a)
      box(0, y, 0.154, w - 0.281, h - 0.066, 0.036, 0x613a29)
      box(0, y, 0.177, w - 0.334, h - 0.128, 0.013, 0x563323)
    }
    box(0, 2.302, 0.129, w + 0.23, 0.076, 0.14, bronze)
    box(0, 2.257, 0.131, w + 0.26, 0.021, 0.168, brass)
    cyl(0, 1.59, 0.199, 0.047, 0.044, 0.047, brass, 0, 0, pi / 2)
    cyl(0, 1.59, 0.221, 0.024, 0.012, 0.024, dark, 0, 0, pi / 2)
  }
  const edge = (w * 0.5 - 0.104) * flip
  box(edge, 1.04, 0.124, 0.081, 0.272, 0.023, handle)
  cyl(edge, 1.088, 0.17, 0.053, 0.091, 0.053, handle, 0, 0, pi / 2)
  box(edge - flip * 0.073, 1.086, 0.21, 0.181, 0.031, 0.033, handle)
  box(edge, 0.979, 0.139, 0.018, 0.039, 0.01, iron)
  for (const y of [0.21, 1.12, 2.03]) cyl(-(w * 0.5 + 0.009) * flip, y, 0.124, 0.033, 0.131, 0.033, handle)
}

function recess({ box, cyl }, h, opening) {
  // 暗井内侧有双层井框与横撑，近距离侧移能看到纵深。
  const bottom = opening ? 0.87 : 0.11,
    height = h - bottom - (opening ? 0.518 : 0.48),
    mid = bottom + height * 0.5
  const width = opening ? pitch : 2.23
  box(0, mid, 0.015, width, height, 0.029, coal, 0, 0, 0, false, [0.028, 0.032, 0.044])
  box(0, bottom, 0.053, width + 0.01, 0.151, 0.132, opening ? 0x80776b : iron)
  box(0, bottom + height, 0.061, width + 0.03, 0.136, 0.151, iron)
  for (const s of [-1, 1]) {
    const x = (width / 2 - 0.049) * s
    box(x, mid, 0.071, 0.09, height, 0.143, opening ? 0x736959 : iron)
    box(x, mid, 0.14, 0.05, height, 0.038, steel)
  }
  if (opening) {
    for (const y of [bottom + 0.089, bottom + 0.387]) cyl(0, y, 0.14, 0.049, width, 0.049, steel, 0, pi / 2)
    for (const s of [-1, 1]) box(0.72 * s, bottom + 0.236, 0.143, 0.036, 0.469, 0.027, steel)
  } else {
    for (let n = -5; n <= 5; n++) cyl(n * 0.181, mid, 0.083, 0.043, height, 0.043, n % 2 ? 0x494638 : 0x5a493f)
    for (const y of [0.49, 1.455, h - 0.81]) box(0, y, 0.113, 2.184, 0.073, 0.047, 0x514e48)
    box(0.091, 1.334, 0.148, 0.213, 0.234, 0.055, 0x443933)
    cyl(0.091, 1.334, 0.177, 0.076, 0.052, 0.076, brass, 0, 0, pi / 2)
  }
}
function serviceBundle({ box, cyl }, i, j, idx, h, open, roll) {
  const full = idx === 6
  const offset = full ? 0.149 : 0.091
  const run = (y, d, col, brace = true) => {
    cyl(0, y, offset, d, pitch, d, col, 0, pi / 2)
    if (brace) {
      const a = (i + j) % 2 ? 0.63 : -0.699
      cyl(a, y, offset, d * 1.34, 0.081, d * 1.34, iron, 0, pi / 2)
      cyl(a + 0.061, y, offset, d * 1.23, 0.039, d * 1.23, steel, 0, pi / 2)
    }
  }
  if (full) {
    run(0.337, 0.188, 0x524f43)
    run(0.598, 0.287, 0x753c2a)
    run(0.806, 0.094, 0x786349, false)
    if (open && roll < 0.741) {
      const x = (i + j) % 2 ? 0.856 : -0.79
      cyl(x, h * 0.492, 0.139, 0.189, h - 0.058, 0.189, 0x704134)
      for (const y of [1.035, 1.873, h - 0.368]) {
        cyl(x, y, 0.133, 0.291, 0.094, 0.291, iron)
        cyl(x, y + 0.051, 0.133, 0.262, 0.034, 0.262, steel)
        box(x, y, 0.055, 0.443, 0.099, 0.103, iron)
      }
      if (roll < 0.371) {
        box(x, 1.462, 0.142, 0.242, 0.269, 0.244, bronze)
        cyl(x, 1.462, 0.28, 0.067, 0.126, 0.067, steel, 0, 0, pi / 2)
        cyl(x, 1.462, 0.347, 0.26, 0.041, 0.26, 0x692a20, 0, 0, pi / 2)
        cyl(x, 1.462, 0.378, 0.203, 0.035, 0.203, dark, 0, 0, pi / 2)
        for (let n = 0; n < 3; n++) box(x, 1.462, 0.403, 0.229, 0.023, 0.025, 0x8f3423, 0, (n * pi) / 3 + 0.23)
        cyl(x, 1.462, 0.413, 0.071, 0.039, 0.071, steel, 0, 0, pi / 2)
      } else {
        for (const dx of [-0.31, -0.441]) {
          cyl(x + dx, 1.578, 0.103, 0.069, 1.593, 0.069, brass)
          cyl(x + dx, 0.913, 0.103, 0.099, 0.07, 0.099, iron)
        }
      }
    }
  } else {
    run(0.289, 0.09, 0x694738)
    run(0.423, 0.113, 0x986144)
    if (roll < 0.31) run(0.563, 0.077, 0xa45d39, false)
  }
  if (roll < 0.81) box(0.251, 0.452, 0.054, 0.103, full ? 0.817 : 0.49, 0.123, iron)
}

export function wallDetail(tools, map, i, j, a, c, h, roll) {
  const { box, cyl } = tools,
    { idx } = map
  const blank = map.blank(i, j)
  const free = blank && random(i, j, 101) > 0.051 && random(i, j, 101) < 0.831
  const axis = a ? j : i
  if (idx === 1) {
    if (free && roll < 0.223) {
      recess(tools, h, false)
      return true
    }
    if (a || roll < 0.61) serviceBundle(tools, i, j, idx, h, blank, roll)
    if (free && roll > 0.734) {
      for (let n = 0; n < 4; n++)
        cyl(-0.815 + n * 0.118, h / 2, 0.061, 0.057, h, 0.057, n % 2 ? 0x81543e : 0x9a7454)
      for (const y of [1, 2.32]) box(-0.64, y, 0.092, 0.585, 0.09, 0.067, iron)
    }
    return !free
  }
  if (idx === 6) {
    serviceBundle(tools, i, j, idx, h, free, roll)
    if (blank && c !== 0)
      for (let k = 0; k < 3; k++) {
        const y = h - 0.662 + k * 0.209
        cyl(0, y, 0.129, 0.169, pitch, 0.169, k === 1 ? 0x823f28 : steel, 0, pi / 2)
        cyl(0.38, y, 0.129, 0.196, 0.086, 0.196, iron, 0, pi / 2)
      }
    return true
  }
  if (idx === 3) {
    const outer = i < 2 || i >= map.w - 2 || j < 2 || j >= map.h - 2
    if (free && (outer || roll < 0.197)) {
      recess(tools, h, true)
      return true
    }
    return !free
  }
  if (idx === 4) {
    if (free && (axis % 3 !== 1 || roll < 0.47)) {
      wardrobe(tools, true, (i + j) % 2 ? 1 : -1, roll > 0.72)
      return true
    }
    if (blank && roll > 0.841) {
      box(0.909, 1.613, 0.037, 0.165, 0.279, 0.064, 0x6a7369)
      box(0.909, 1.608, 0.072, 0.134, 0.242, 0.023, pale)
      cyl(0.909, 1.66, 0.091, 0.067, 0.025, 0.067, 0xad4930, 0, 0, pi / 2)
    }
    return !free
  }
  if (idx === 7) {
    const guest = free && (axis % 3 === 1 || roll > 0.762)
    if (guest) wardrobe(tools, false, (i + j) % 2 ? 1 : -1, false)
    for (const side of [-1, 1]) {
      const x = side * 1.272
      box(x, h * 0.5, 0.044, 0.057, h, 0.089, 0x4a2c21)
      box(x, h * 0.5, 0.092, 0.009, h, 0.01, brassTrim)
      if (guest) continue
      box(side * 0.626, 0.495, 0.021, 1.152, 0.556, 0.034, 0x563224)
      box(side * 0.626, 0.495, 0.044, 1.034, 0.443, 0.022, 0x402219)
      box(side * 0.626, 0.495, 0.064, 1.002, 0.409, 0.024, 0x553020)
    }
    box(0, h - 0.167, 0.034, pitch, 0.124, 0.069, 0x583321)
    box(0, h - 0.228, 0.055, pitch, 0.016, 0.08, brassTrim)
    box(0, h - 0.104, 0.063, pitch, 0.027, 0.102, brass)
    box(0, 0.831, 0.033, pitch, 0.037, 0.064, 0x8c6036)
    return guest || !free
  }
  if (idx === 5 && map.district(i, j)?.no >= 1) {
    if (free && roll > 0.728) {
      box(-0.791, h / 2, 0.099, 0.156, h, 0.183, 0x201e20)
      for (const y of [1.1, 1.714, 2.31]) box(-0.791, y, 0.19, 0.287, 0.064, 0.058, 0x5b5048)
    }
    return !free
  }
  return !free
}
export function overhead(b, env, i, j, x, z) {
  const { idx, h, map } = env
  if (idx === 3 && j % 3 === 0) {
    b.box(x, h - 0.197, z - 0.414, pitch, 0.394, 0.382, 0x766e5e)
    b.box(x, h - 0.384, z - 0.413, pitch, 0.053, 0.48, 0x6a655c)
  }
  if (idx === 6 && i % 3 !== 0 && j % 4 === 2) {
    for (let n = 0; n < 2; n++) {
      const off = z - 0.584 - n * 0.327
      b.cyl(x, h - 0.33, off, 0.244, pitch, 0.244, n ? 0x713523 : 0x554c40, 0, pi / 2)
      b.cyl(x - 0.93, h - 0.33, off, 0.318, 0.094, 0.318, iron, 0, pi / 2)
    }
    b.box(x + 0.312, h - 0.471, z - 0.75, 0.069, 0.052, 0.739, iron)
    b.box(x + 0.312, h - 0.236, z - 1.081, 0.04, 0.459, 0.04, steel)
  }
  if (idx === 7 && i % 2 === 0) {
    b.box(x - 1.182, h - 0.066, z, 0.138, 0.132, pitch, 0x5a3826)
    b.box(x - 1.181, h - 0.137, z, 0.048, 0.017, pitch, brass)
  }
  if (idx === 5 && map.district(i, j)?.no >= 1 && i % 4 === 1) {
    b.box(x - 0.88, h - 0.133, z, 0.499, 0.177, pitch, 0x272426)
    for (const t of [-1, 1]) b.box(x - 0.88 + t * 0.23, h - 0.211, z, 0.05, 0.086, pitch, steel)
  }
}
