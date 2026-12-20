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
      if (map.at(i, j) === '.' && lx === 0 && north && south) arch(b, x, z, Math.PI / 2, h, 2.625, 1.305, 1.92, 1.96)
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
      b.box(x + half * a, h + 0.805, z + half * c, a ? 0.095 : CELL, 1.63, c ? 0.095 : CELL, white, 0, 0, 0, 'ceramic')
    }
    b.box(x, h + 1.62, z, CELL + 0.04, 0.041, CELL + 0.04, 0xf4fffe, 0, 0, 0, true)
    glows.push([x, h - 0.026, z, 0xd9ffff, 4, 0.18])
  }
}
