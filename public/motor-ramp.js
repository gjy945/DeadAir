import { Strata } from './strata.js'
import { ledge } from './landing.js'

export const deckNames = ['B2', 'B1', '1F', '2F', '3F', 'RF']
export const donor = (s) => 1 + (s.nonce & 1)
export const doubleFlash = (t) => t % 1.7 < 0.15 || (t % 1.7 > 0.29 && t % 1.7 < 0.44)
export function rushAt(rush, t) {
  const d = Math.max(0, t - rush.at - 1.65) * 12
  return { x: rush.sign > 0 ? 122.5 + d : 160.9 - d, z: 211.25, baseY: rush.baseY, warning: d === 0, d }
}
export function motorRamp(map) {
  const space = new Strata(32),
    mouth = { x: 170.3, z: 193.7, baseY: 0 }
  const contains = (x, z) => x >= 119.6 && x < 169 && z >= 171.6 && z <= 215.8
  const stations = [
    [122, 190, 4, '取备用电瓶'],
    [124.6, 185, 12, '拆启动继电器'],
    [124.6, 201, 12, '拆启动继电器'],
    [156.4, 193.7, 20, '安装电瓶和继电器'],
  ].map(([x, z, baseY, label], slot) => ({
    x,
    z,
    baseY,
    label,
    kind: 'motor',
    slot,
    id: 5001 + slot,
    rot: slot === 3 ? -Math.PI / 2 : Math.PI / 2,
  }))
  const cars = [
    { x: 122.2, z: 185, baseY: 12 },
    { x: 122.2, z: 201, baseY: 12 },
    { x: 158.8, z: 193.7, baseY: 20 },
  ]
  const pillars = []
  for (const x of [120.25, 128.32, 155.08, 163.15])
    for (const z of [180.32, 189.24, 198.16, 207.08]) pillars.push({ x, z })
  for (let f = 0; f < 6; f++) {
    const y = 4 * f
    const slab = (x0, x1, z0, z1, west = y) => space.slab(x0, x1, z0, z1, west, y, { thickness: 0.32 })
    slab(119.6, 128.7, 171.6, 215.8)
    slab(154.7, 163.8, 171.6, 215.8)
    slab(128.7, 154.7, 206.7, 215.8)
    if (f < 5) slab(128.7, 154.7, 171.6, 180.7, y + 4)
  }
  function hits(x, z, y, ray = false) {
    if (x < 119.85 || z < 171.85 || z > 215.55) return true
    if (x > 163.8) return y > 3.96 || z < 192.4 || z > 197.6
    if (z < 180.7 && x >= 128.7 && x <= 154.7 && y < ((154.7 - x) * 4) / 26 - 0.22) return true
    if (x > 128.7 && x < 154.7 && z > 180.7 && z < 206.7) return !ray || y % 4 < 1.09
    if (x > 154.4 && z < 180.7 && x < 154.85 && y >= 19.9) return true
    if (y < 20 && pillars.some((a) => Math.abs(x - a.x) < 0.33 && Math.abs(z - a.z) < 0.33)) return true
    if (Math.abs(x - 121.3) < 0.65 && Math.abs(z - 190) < 0.54 && y >= 4 && y < 5.1) return true
    return cars.some(
      (a) => Math.abs(x - a.x) < 2.31 && Math.abs(z - a.z) < 0.98 && y >= a.baseY && y < a.baseY + 1.8,
    )
  }
  const floor = space.floor.bind(space),
    layers = space.layers.bind(space),
    cap = space.headroom.bind(space),
    fits = space.fits.bind(space)
  space.floor = (x, z, limit) => {
    if (contains(x, z)) return floor(x, z, limit)
    const h = ledge(map, x, z)
    return h <= limit ? h : 0
  }
  space.headroom = (x, z, y, r) => (contains(x, z) && x <= 163.8 ? cap(x, z, y, r) : 3.96)
  space.fits = (x, z, y, r, h = 1.81) => (contains(x, z) && x <= 163.8 ? fits(x, z, y, r, h) : y + h <= 3.96)
  space.layers = (x, z) =>
    contains(x, z) ? layers(x, z) : x >= 169 && x < 172 && z >= 192.4 && z <= 197.6 ? [0] : []
  return { space, contains, hits, stations, mouth, cars, pillars }
}
