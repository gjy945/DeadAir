import { corkBuoy } from './remnants.js'
import { oldBaths, pennants } from './natatorium.js'
import * as T from './vendor/three.module.min.js'
import { CELL, center } from './levels.js'
const white = 0xf4f6f1

// 柱廊与券洞都是真实的三维几何。水面上的反射相机和手电的深度相机共用这些几何。
export function arch(b, x, z, turn, top, span = 5.2, rise = 1.91, thick = 1.18, shoulder = 1.84) {
  const s = new T.Shape()
  const half = span / 2
  s.moveTo(-half, shoulder)
  s.lineTo(-half, top)
  s.lineTo(half, top)
  s.lineTo(half, shoulder)
  for (let i = 0; i <= 34; i++) {
    const a = (i * Math.PI) / 34
    s.lineTo(rise * Math.cos(a), shoulder + rise * Math.sin(a))
  }
  s.lineTo(-half, shoulder)
  const geo = new T.ExtrudeGeometry(s, {
    depth: thick,
    steps: 1,
    bevelEnabled: true,
    bevelSize: 0.017,
    bevelThickness: 0.015,
    bevelSegments: 2,
  })
  geo.translate(0, 0, -thick * 0.5)
  b.mesh(geo, x, 0, z, 1, 1, 1, white, turn, 0, 0, 'ceramic')
  geo.dispose()
}
export function bathe(b, env, glows) {
  const { map, h } = env
  if (map.landmarks) {
    oldBaths(b)
    pennants(b)
    corkBuoy(b)
    // 侧廊错开柱距，最后一道高券之后只剩一个狭口。
    for (const j of [17, 12, 7]) {
      for (const i of [8, 10, 12, 14, 16]) {
        arch(b, center(i), center(j), 0, h - 0.012, 5.2, 2.008, 1.16, j === 12 ? 2.45 : 1.89)
      }
    }
    for (const i of [7, 17]) {
      for (const j of [9.5, 14.5]) {
        const x = center(i),
          z = center(j)
        // 扶手沿踏步边缘折弯，伸入水面，反射相机与主相机共用。
        for (const sign of [-1, 1]) {
          const side = i === 7 ? -1 : 1
          const points = [
            [1.45, -0.08],
            [1.45, 0.85],
            [1.52, 1.02],
            [3.32, 1.98],
            [3.42, 1.93],
            [3.42, 1.18],
          ]
          const path = new T.CatmullRomCurve3(points.map(([a, y]) => new T.Vector3(side * a, y, sign * 2.29)))
          const rail = new T.TubeGeometry(path, 42, 0.037, 10, false)
          b.mesh(rail, x, 0, z, 1, 1, 1, 0xa9bac0)
          rail.dispose()
          for (const [a, y] of [
            [1.45, 0.16],
            [3.42, 1.21],
          ])
            b.cyl(x + side * a, y, z + sign * 2.29, 0.169, 0.034, 0.169, 0x627477)
        }
        for (let k = 0; k < 8; k++) {
          const left = i === 7 ? 1 : -1
          const cy = 0.15 * (k + 1)
          b.box(x - left * (1.4 + 0.29 * k), cy * 0.5, z, 0.306, cy, 4.91, white, 0, 0, 0, 'ceramic')
        }
      }
    }
  }
  for (const a of map.paths.concat(map.obstacles)) {
    const { i, j, x, z } = a
    if (map.district(i, j)) {
      const lx = (i - map.core.w + 1) % 6,
        ly = j % 6
      const north = map.at(i, j - 1) === '#',
        south = map.at(i, j + 1) === '#'
      const west = map.at(i - 1, j) === '#',
        east = map.at(i + 1, j) === '#'
      if (map.at(i, j) === '.' && lx === 0 && north && south)
        arch(b, x, z, Math.PI / 2, h, 2.625, 1.305, 1.92, 1.96)
      else if (map.at(i, j) === '.' && ly === 0 && west && east) arch(b, x, z, 0, h, 2.625, 1.305, 1.92, 1.96)
      else if (((lx === 0 && ly === 3) || (ly === 0 && lx === 3)) && !north && !south && !east && !west) {
        const turn = lx === 0 ? Math.PI / 2 : 0
        const should = 2.42
        const dx = turn === 0 ? 1 : 0,
          dz = turn === 0 ? 0 : 1
        if (map.at(i - dx, j - dz) === '.' && map.at(i + dx, j + dz) === '.')
          arch(b, x, z, turn, h, CELL * 3, 3.215, 1.1, should)
      }
    }
    if (map.at(i, j) === 'O' && map.district(i, j)) {
      const c = new T.CylinderGeometry(1.084, 1.084, h, 36, 10)
      b.mesh(c, x, h / 2, z, 1, 1, 1, white, 0, 0, 0, 'ceramic')
      c.dispose()
    }
    const sky = env.sky?.[j * map.w + i]
    if (!sky) continue
    // 采光口有一米多深。高处的玻璃反映到水面而不遮住弧面。
    const half = CELL * 0.5
    for (const [a, c] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ]) {
      if (env.sky[(j + c) * map.w + i + a]) continue
      b.box(
        x + half * a,
        h + 0.805,
        z + half * c,
        a ? 0.095 : CELL,
        1.63,
        c ? 0.095 : CELL,
        white,
        0,
        0,
        0,
        'ceramic',
      )
    }
    b.box(x, h + 1.62, z, CELL + 0.04, 0.041, CELL + 0.04, 0xf4fffe, 0, 0, 0, true)
    for (let n = -2; n < 2; n++)
      b.box(x + (n * CELL) / 4, h + 0.036, z, n === -2 ? 0.079 : 0.042, 0.089, CELL, 0x55605a)
    for (let n = -1; n < 1; n++) b.box(x, h + 0.033, z + (n * CELL) / 2, CELL, 0.081, 0.058, 0x666b5f)
    glows.push([x, h - 0.026, z, 0xd9ffff, 4, 0.18])
  }
}

// 水线附近的旧溢水管和救生设施固定在窗下，不占用通道。
export function poolWall(b, tools, i, j, seed) {
  const { box, cyl, coords } = tools
  function bend(points, r, tint) {
    const path = new T.CatmullRomCurve3(
      points.map(([u, y, v]) => {
        const [x, z] = coords(u, v)
        return new T.Vector3(x, y, z)
      }),
    )
    const tube = new T.TubeGeometry(path, 36, r, 10, false)
    b.mesh(tube, 0, 0, 0, 1, 1, 1, tint)
    tube.dispose()
  }
  const rail = 0x89918a,
    iron = 0x4a4033
  if (j !== 5 || i < 7 || i > 17) return
  cyl(0, 0.263, 0.098, 0.063, 2.6, 0.063, iron, 0, Math.PI / 2)
  for (const x of [-1.22, 0.67]) {
    box(x, 0.263, 0.037, 0.058, 0.13, 0.077, 0x3a3731)
    cyl(x, 0.263, 0.098, 0.084, 0.044, 0.084, 0x7d6852, 0, Math.PI / 2)
  }
  if (i === 11 || i === 16) {
    for (const x of [-0.286, 0.286]) {
      bend(
        [
          [x, 0.86, 0.006],
          [x, 0.86, 0.154],
          [x, 0.817, 0.271],
          [x, 0.682, 0.314],
          [x, -0.038, 0.314],
        ],
        0.028,
        rail,
      )
      cyl(x, 0.862, 0.029, 0.131, 0.06, 0.131, iron, 0, 0, Math.PI / 2)
      cyl(x, 0.862, 0.058, 0.091, 0.011, 0.091, rail, 0, 0, Math.PI / 2)
    }
    for (let k = 0; k < 3; k++) {
      box(0, 0.077 + k * 0.256, 0.315, 0.55, 0.043, 0.124, rail)
      for (let m = -1; m < 2; m++) box(0, 0.1 + k * 0.256, 0.315 + m * 0.034, 0.543, 0.006, 0.013, 0x292723)
    }
  } else if (i === 10 || i === 14) {
    // 窗间有一只褪色的四段式救生圈，绳索垂向水面。
    const x = i === 10 ? 0.52 : -0.38
    const point = (a) => [x + 0.341 * Math.cos(a), 0.763 + 0.341 * Math.sin(a), 0.155]
    for (let k = 0; k < 8; k++) {
      const a = (Math.floor(k / 2) * Math.PI) / 2 + (k % 2 ? 0.34 : 0)
      const t = k % 2 ? Math.PI / 2 - 0.34 : 0.34
      bend(
        Array.from({ length: 6 }, (_, m) => point(a + (t * m) / 5)),
        0.079,
        k % 2 ? 0x9b4323 : 0xd0b883,
      )
    }
    box(x, 1.104, 0.083, 0.043, 0.146, 0.197, iron)
    bend(
      [
        [x + 0.352, 0.76, 0.189],
        [x + 0.413, 0.328, 0.111],
        [x + 0.476, 0.094, 0.18],
        [x + 0.671, -0.017, 0.247],
      ],
      0.011,
      0x857258,
    )
  } else if (seed > 0.35) {
    box(-0.66, 0.677, 0.018, 0.333, 0.238, 0.034, 0x4c524e)
    for (let k = 0; k < 7; k++) box(-0.66, 0.589 + k * 0.029, 0.04, 0.297, 0.013, 0.026, 0x24231e, 0, 0, 0.37)
  }
}
