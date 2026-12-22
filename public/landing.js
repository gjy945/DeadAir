import { deskKind, footprint } from './placement.js'

// 城市建筑的标高按米计。和物件摆放共用朝向，避免桌面挡住空地，或在靠背外踩空。
export const roomHeight = Object.freeze([3.56, 4.16, 6.48, 3.96, 3.72, 4.02, 3.88, 3.68, 6.56, 4.42])
export function facingSign(at, i, j) {
  const r = Math.sin(i * 127.1 + j * 311.7 + 10 * 37.41) * 43758.5453123
  return at(i, j + 1) === '#' || (at(i, j - 1) !== '#' && r - Math.floor(r) > 0.6) ? -1 : 1
}
export function furnitureTop(kind, s, at, i, j, idx, core, stage) {
  const front = facingSign(at, i, j)
  if (deskKind(kind)) {
    const [x, z] = footprint(kind)
    const clutter =
      {
        desk: idx === 7 ? [[0, -0.1, 0.365, 0.223]] : [[-0.55, -0.05, 0.25, 0.22]],
        exam: [
          [0.426, -0.081, 0.152, 0.15],
          [-0.473, 0.119, 0.16, 0.126],
        ],
        clinic: [[0.309, -0.181, 0.196, 0.137]],
        parcel: [
          [0.41, -0.127, 0.21, 0.216],
          [-0.56, 0.019, 0.215, 0.202],
        ],
        projection: [[-0.474, 0.02, 0.194, 0.19]],
      }[kind] || []
    return (a, b) => {
      if (Math.abs(a) >= x || Math.abs(b) >= z) return 0
      for (const [u, v, w, d] of clutter)
        if (Math.abs(a * front - u) < w && Math.abs(b * front - v) < d) return Infinity
      return 0.788
    }
  }
  if (kind === 'sofa' || kind === 'chairs' || kind === 'luggage' || kind === 'wheel') {
    const [x, z] = footprint(kind)
    return (a, b) => {
      if (Math.abs(a) >= x || Math.abs(b) >= z) return 0
      if (b * front < -(kind === 'chairs' ? 0.218 : 0.271)) return Infinity
      if (kind === 'chairs') return 0.6
      if (kind === 'wheel') return 0.57
      if (kind === 'luggage' && Math.abs(a) < 0.338) return Infinity
      return 0.47
    }
  }
  if (kind === 'drums')
    return (x, z) => (Math.hypot(x - Math.round(x / 0.67) * 0.67, z) < 0.32 && Math.abs(x) < 1 ? 0.93 : 0)
  if (kind === 'consignment')
    return (x, z) =>
      Math.abs(x) < 0.76 && Math.abs(z) < 0.635 ? (Math.abs(x) < 0.245 ? 0.34 * 3.6 : 0.34 * 2.4) : 0
  if (kind === 'service') return (x, z) => (Math.abs(x) < 0.7 && Math.abs(z) < 0.49 ? 0.924 : 0)
  if (kind) return null
  if (s === 'B')
    return (x, z) => (Math.abs(x) >= 0.62 || Math.abs(z) >= 1.12 ? 0 : Math.abs(z) > 0.922 ? Infinity : 0.88)
  if (s === 'T')
    return (x, z) =>
      Math.abs(x) < 1.12 && Math.abs(z) < 0.63
        ? x > -0.05 && x < 0.68 && Math.abs(z) < 0.33
          ? Infinity
          : 0.883
        : 0
  if (s === 'A' && idx === 8 && i < core.w - 1) {
    const pair = (j - 6) % 4 < 2
    return (x, z) => {
      if (Math.abs(x) >= 1.28 || Math.abs(z) >= (pair ? 1.085 : 0.49)) return 0
      if (stage() < 3) return Infinity
      const local = pair ? z - Math.sign(z) * 0.65 : z
      return local > 0.21 ? Infinity : local < -0.325 ? 0 : 0.532
    }
  }
  if (s === 'A') return (x, z) => (Math.abs(x) >= 1.28 || Math.abs(z) >= 0.49 ? 0 : z > 0.27 ? Infinity : 0.47)
  return null
}
export const elevation = (p) => (p.baseY || 0) + (p.lift || 0)

// 只在身前有可落脚的高物体时提高起跳冲量。空地保留原跑跳节奏。
export function launchSpeed(map, p, k) {
  const len = Math.hypot(k.side, k.fwd)
  if (!len || !map.support) return 4.5
  const x = (k.side * Math.cos(p.yaw) - k.fwd * Math.sin(p.yaw)) / len
  const z = (-k.fwd * Math.cos(p.yaw) - k.side * Math.sin(p.yaw)) / len
  for (let d = 0.12; d <= (k.run ? 1.73 : 1.05); d += 0.09) {
    const top = map.support(p.x + x * d, p.z + z * d)
    if (!top) continue
    if (!Number.isFinite(top)) break
    const rise = top - (p.baseY || 0)
    if (rise > 0.49) return Math.sqrt(38.4 * (rise + 0.105))
    break
  }
  return 4.5
}
export function ledge(map, x, z, r = 0.24) {
  if (!map.support) return 0
  let top = 0
  for (const dx of [-r, 0, r])
    for (const dz of [-r, 0, r]) {
      const h = map.support(x + dx, z + dz)
      if (Number.isFinite(h)) top = Math.max(top, h)
    }
  return top
}
