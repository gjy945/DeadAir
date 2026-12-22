import {filmFixture} from './office.js'
import { tile } from './levels.js'

// 与导航格分开。门框净宽约 1.36 米，较宽的躯干通过门洞时收拢外侧肢体。
export const bodyRadius = [0.53, 0.408, 0.52, 0.51, 0.5, 0.45, 0.36, 0.39, 0.44, 0.48]
export function bodyFits(map, x, z, r = bodyRadius[map.idx] || 0.4, feet = 0) {
  if (map.filmDock && filmFixture(map.filmDock(x,z),x,z,r)) return false
  if (map.space && !map.space.fits(x, z, feet, r, map.episode === 10 && r > 0.3 ? 1.96 : 1.81)) return false
  const i = tile(x),
    j = tile(z)
  if (map.features?.closed?.[j * map.w + i]) return false
  const a = map.features?.cellAt?.(x, z)
  if (
    a?.kind === 'ward' &&
    a.room &&
    Math.abs((a.x - x) * a.dx + (a.z - z) * a.dz) < r + 0.14 &&
    Math.abs((a.x - x) * a.dz - (a.z - z) * a.dx) + r > 0.68
  )
    return false
  for (const dx of [-r, 0, r])
    for (const dz of [-r, 0, r]) {
      const u = x + dx,
        v = z + dz
      if (
        map.features?.closed?.[tile(v) * map.w + tile(u)] ||
        (map.collision ? map.collision(u, v, feet) : map.wall(tile(u), tile(v)))
      )
        return false
    }
  return true
}
export function passage(map, a, b, r = bodyRadius[map.idx] || 0.4) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.21))
  let y = a.baseY || 0
  for (let i = 1; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps,
      z = a.z + ((b.z - a.z) * i) / steps
    if (map.space) {
      const next = map.space.floor(x, z, y + 0.215)
      if (Math.abs(y - next) > 0.215) return false
      y = next
    }
    if (!bodyFits(map, x, z, r, y)) return false
  }
  return !map.space || Math.abs(y - (b.baseY || 0)) < 0.12
}
// 插值不能抄过凸墙角。两轴都能走时优先沿剩余距离较大的那一轴滑行。
export function slideBody(map, p, dx, dz) {
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / 0.1))
  dx /= count
  dz /= count
  for (let j = 0; j < count; j++) {
    if (map.space) {
      const attempt = (x, z) => {
        const y = p.baseY || 0
        const foot = map.space.floor(x, z, y + 0.215)
        if (Math.abs(y - foot) > 0.215 || !bodyFits(map, x, z, undefined, foot)) return false
        p.x = x
        p.z = z
        p.baseY = foot
        return true
      }
      if (
        !attempt(p.x + dx, p.z + dz) &&
        !(Math.abs(dz) > Math.abs(dx) && attempt(p.x, p.z + dz)) &&
        !attempt(p.x + dx, p.z)
      )
        attempt(p.x, p.z + dz)
      continue
    }
    if (bodyFits(map, p.x + dx, p.z + dz)) {
      p.x += dx
      p.z += dz
    } else if (Math.abs(dz) > Math.abs(dx) && bodyFits(map, p.x, p.z + dz)) p.z += dz
    else if (bodyFits(map, p.x + dx, p.z)) p.x += dx
    else if (bodyFits(map, p.x, p.z + dz)) p.z += dz
  }
}
