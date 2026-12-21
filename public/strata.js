// 米制支撑面。楼板上缘按真实坡度连续变化，踏步网格只影响落脚外观，不逐级抬相机。
import { elevation } from './landing.js'
export const separation = (a, b) => Math.hypot(a.x - b.x, a.z - b.z, elevation(a) - elevation(b))
const step = 0.215,
  epsilon = 1e-5
function inside(p, x, z, r = 0) {
  return (
    x >= p.x0 - r - epsilon && x <= p.x1 + r + epsilon && z >= p.z0 - r - epsilon && z <= p.z1 + r + epsilon
  )
}
export function top(p, x, z) {
  return (
    p.y0 +
    (p.y1 - p.y0) * Math.min(1, Math.max(0, p.alongZ ? (z - p.z0) / (p.z1 - p.z0) : (x - p.x0) / (p.x1 - p.x0)))
  )
}
// 梯段最低点可能在肩膀外缘。支撑面仍按脚下中心取样。
function underside(s, x, z, r) {
  const delta = Math.sign(s.y1 - s.y0) * r
  return top(s, s.alongZ ? x : x - delta, s.alongZ ? z - delta : z) - s.thickness
}
// 对有限厚度斜板做解析线段裁剪。即使上下层的人站在完全相同的平面坐标，也不能隔板互相看见。
function crosses(p, a, b, ha, hb) {
  let t0 = 0,
    t1 = 1
  function clip(origin, delta, min, max) {
    if (Math.abs(delta) < 1e-8) return origin >= min && origin <= max
    const u = (min - origin) / delta,
      v = (max - origin) / delta
    t0 = Math.max(t0, Math.min(u, v))
    t1 = Math.min(t1, Math.max(u, v))
    return t0 <= t1
  }
  if (!clip(a.x, b.x - a.x, p.x0, p.x1) || !clip(a.z, b.z - a.z, p.z0, p.z1)) return false
  const slope = (p.y1 - p.y0) / (p.alongZ ? p.z1 - p.z0 : p.x1 - p.x0)
  const start = ha - p.y0 - slope * (p.alongZ ? a.z - p.z0 : a.x - p.x0)
  return clip(start, hb - ha - slope * (p.alongZ ? b.z - a.z : b.x - a.x), -p.thickness, 0)
}
export class Strata {
  constructor(ceiling = Infinity, base = 0) {
    this.ceiling = ceiling
    this.base = base
    this.slabs = []
    this.rails = []
  }
  slab(x0, x1, z0, z1, y0, y1 = y0, { alongZ = false, thickness = 0.12, steps = 0 } = {}) {
    if (!(x1 > x0 && z1 > z0 && thickness > 0)) throw Error('楼板尺寸错误')
    const p = { x0, x1, z0, z1, y0, y1, alongZ, thickness, steps }
    this.slabs.push(p)
    return p
  }
  rail(s, side, from = 0, to = 1) {
    const r = { s, side, from, to }
    this.rails.push(r)
    return r
  }
  floor(x, z, limit) {
    let found = this.base
    for (const p of this.slabs) {
      if (!inside(p, x, z)) continue
      const h = top(p, x, z)
      if (h <= limit + epsilon && h > found) found = h
    }
    return found
  }
  headroom(x, z, y, r = 0) {
    let cap = this.ceiling
    for (const s of this.slabs) {
      if (!inside(s, x, z, r)) continue
      if (top(s, x, z) > y + step) cap = Math.min(cap, underside(s, x, z, r))
    }
    return cap
  }
  // 肩宽用于栏杆和头顶，脚底用中心点。由侧面撞上梯段时不能被吸到上面。
  fits(x, z, y, r, height = 1.81) {
    if (y + height > this.ceiling + epsilon) return false
    for (const s of this.slabs) {
      if (!inside(s, x, z, r)) continue
      const h = top(s, x, z)
      if (h > y + step && underside(s, x, z, r) < y + height - epsilon) return false
    }
    for (const { s, side, from, to } of this.rails) {
      const a = s.alongZ ? z : x,
        b = s.alongZ ? x : z,
        lo = s.alongZ ? s.z0 : s.x0,
        hi = s.alongZ ? s.z1 : s.x1,
        edge = side < 0 ? (s.alongZ ? s.x0 : s.z0) : s.alongZ ? s.x1 : s.z1
      if (Math.abs(b - edge) > r + 0.035 || a < lo + (hi - lo) * from - r || a > lo + (hi - lo) * to + r)
        continue
      const deck = top(s, x, z)
      if (y < deck + 1.02 && y + height > deck - 0.08) return false
    }
    return true
  }
  layers(x, z) {
    const floors = new Set([this.base])
    for (const s of this.slabs) if (inside(s, x, z)) floors.add(top(s, x, z))
    return [...floors].filter(Number.isFinite)
  }
  blocks(a, b, ha = elevation(a) + 1.1, hb = elevation(b) + 1.1) {
    return this.slabs.some((s) => crosses(s, a, b, ha, hb))
  }
  acoustics(a, b) {
    let d = separation(a, b)
    for (const s of this.slabs) if (crosses(s, a, b, elevation(a) + 1.42, elevation(b) + 0.35)) d += 6
    return d
  }
  // 飞行时 lift 存相对下方支撑面的高度，跨出桥沿的第一帧保持世界标高不变。
  settle(p) {
    const y = elevation(p),
      flying = !!p.vy || p.lift > 0
    const ground = this.floor(p.x, p.z, y + step)
    p.baseY = ground
    if (flying && ground > y + epsilon && p.vy <= 0) {
      p.lift = p.vy = 0
      p.landings = (p.landings || 0) + 1
    } else if (!flying && y - ground <= step) p.lift = 0
    else {
      p.lift = Math.max(0, y - ground)
      if (!flying) p.launch = false
    }
  }
  fly(p, dt, gravity) {
    const y = elevation(p)
    const cap = this.headroom(p.x, p.z, y, 0.24) - 1.84
    const next = Math.min(cap, y + p.vy * dt - 0.5 * gravity * dt * dt)
    p.vy = next >= cap ? 0 : p.vy - gravity * dt
    p.baseY = this.floor(p.x, p.z, y)
    p.lift = next - p.baseY
    if (p.vy <= 0 && p.lift <= 0) {
      p.lift = p.vy = 0
      p.landings = (p.landings || 0) + 1
    }
  }
}
export function warehouseBridge(center, ceiling) {
  const space = new Strata(ceiling)
  const z = center(13)
  const stairs = (a, b, y0, y1, steps = 0) =>
    space.slab(center(a), center(b), z - 0.89, z + 0.89, y0, y1, { steps })
  const west = stairs(7, 9, 0, 2.12, 14),
    deck = stairs(9, 15, 2.12, 2.12),
    east = stairs(15, 17, 2.12, 0, 14)
  for (const s of [west, east]) for (const sign of [-1, 1]) space.rail(s, sign)
  space.rail(deck, -1)
  // 南边缺一段护栏，紧急时可以跳回下层。缺口正对向南的通道。
  space.rail(deck, 1, 0, 0.105)
  space.rail(deck, 1, 0.228, 1)
  return space
}
