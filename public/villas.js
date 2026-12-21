import { Strata } from './strata.js'
export const floorY = 3.18
export const avenues = [12, 80, 148],
  crossStreets = [16, 63, 107, 153, 188],
  townW = 161,
  townH = 210
export const homes = []
function lot(road, side, j, radio, storey = false, stucco = false) {
  homes.push({ i: avenues[road] + side * 6, j, radio, storey, stucco, f: -side })
}
lot(1, -1, 198, 1, true, true)
lot(1, 1, 196, 5)
lot(0, -1, 167, 2, true)
lot(0, 1, 167, 3, true)
lot(2, 1, 180, 6, true, true)
lot(0, -1, 100, 7, true, true)
lot(2, -1, 81, 8, false, true)
lot(1, 1, 46, 9, true)
lot(0, 1, 24, 10, true)
lot(2, -1, 25, 11, true)
lot(1, 1, 10, 4, true, true)
for (const [road, side, j] of [
  [0, 1, 192],
  [0, 1, 130],
  [0, -1, 56],
  [1, -1, 161],
  [1, 1, 138],
  [1, -1, 114],
  [1, 1, 91],
  [1, -1, 71],
  [1, -1, 35],
  [2, -1, 142],
  [2, 1, 121],
  [2, 1, 68],
  [2, 1, 39],
]) {
  lot(road, side, j, 0, false, j % 3 === 1)
}
export const upper = (n) => [6, 7, 9, 10, 11].includes(n)
export const roadAt = (p, c) =>
  avenues.some((i) => Math.abs(p.x - (i + 0.5) * c) < 3.9) ||
  crossStreets.some((j) => Math.abs(p.z - (j + 0.5) * c) < 3.9)
export const indoors = (p, c) =>
  homes.some((h) => Math.abs(p.x - (h.i + 0.5) * c) < 6.5 && Math.abs(p.z - (h.j + 0.5) * c) < 6.5)
export const lanterns = [
  [10, 168],
  [14, 168],
]
for (const i of avenues) {
  for (let j = 5; j < townH - 3; j += 6) {
    if ((i === 12 && Math.abs(j - 168) < 6) || crossStreets.some((a) => Math.abs(a - j) < 3)) continue
    lanterns.push([i + (j % 12 === 5 ? 2 : -2), j])
  }
}
for (const j of crossStreets)
  for (let i = 6; i < townW - 4; i += 8)
    if (avenues.every((a) => Math.abs(a - i) > 3)) lanterns.push([i, j + (i % 16 === 6 ? 2 : -2)])
export function town() {
  const rows = Array.from({ length: townH }, (_, j) =>
    Array.from({ length: townW }, (_, i) => (i && j && i < townW - 1 && j < townH - 1 ? '.' : '#')),
  )
  for (const { i, j, radio, f, storey } of homes) {
    for (let u = -2; u <= 2; u++)
      for (let v = -2; v <= 2; v++) if (Math.max(Math.abs(u), Math.abs(v)) === 2) rows[j + v][i + u * f] = '#'
    rows[j][i + 2 * f] = '.'
    rows[j - 1][i - 2 * f] = '.'
    if (radio) rows[j - 1][i] = radio.toString(16)
    rows[j + 1][storey ? i + f : i] = radio === 5 || radio === 4 ? 'R' : 'T'
    rows[j - 1][i + f] = radio === 1 ? 'O' : 'R'
    if (!storey && j % 2) rows[j][i - f] = 'T'
  }
  for (const [i, j] of lanterns) rows[j][i] = 'P'
  rows[206][80] = 'S'
  rows[1][80] = 'X'
  return rows.map((r) => r.join('')).join('\n')
}
// 南端起步，北端转回二楼。入口后退 1.3 米，背巷在高端梯底穿过。
export function villaSpace(center) {
  const space = new Strata(6.34)
  const districts = new Map()
  for (const h of homes)
    if (h.storey) {
      const x = center(h.i),
        z = center(h.j),
        f = h.f
      const area = new Strata(6.34)
      const slab = (l, r, a, b, ...args) =>
        area.slab(x + (f === 1 ? l : -r), x + (f === 1 ? r : -l), z + a, z + b, ...args)
      const stair = slab(-3.58, -1.76, -2.55, 2.55, floorY, 0, { alongZ: true, steps: 19 })
      area.rail(stair, f, 0.12, 0.88)
      slab(-1.76, 3.9, -3.9, 3.9, floorY)
      slab(-3.9, -1.76, -3.9, -2.55, floorY)
      slab(-3.9, -1.76, 2.55, 3.9, floorY)
      area.rail(slab(-1.77, -1.75, -2.55, 2.55, floorY, floorY, { alongZ: true }), -f, 0.13, 0.89)
      districts.set(h, area)
      space.slabs.push(...area.slabs)
    }
  const empty = new Strata()
  const at = (x, z) => {
    for (const [h, s] of districts)
      if (Math.abs(x - center(h.i)) <= 7.1 && Math.abs(z - center(h.j)) <= 7.1) return s
    return empty
  }
  for (const name of ['floor', 'fits', 'layers', 'headroom'])
    space[name] = (x, z, ...args) => at(x, z)[name](x, z, ...args)
  return space
}
