import { indoors } from '../public/villas.js'
import { fogPulse } from '../public/valley-fog.js'
import { streetLit } from '../public/suburb.js'
import { CELL, len, sight } from '../public/levels.js'
import { elevation } from '../public/landing.js'

// 视线从眼睛投至头、胸，不用脚下可走性来判断。门、墙、车体和高柜始终挡光。
const eyes = [1.69, 0.88, 0.63, 1.58, 1.27, 1.77, 1.81, 1.43, 1.68, 1.52]
const halfAngle = [62, 78, 55, 48, 70, 60, 68, 70, 59, 0]
const cosines = halfAngle.map((d) => Math.cos((d * Math.PI) / 180))
export const towards = (e, p) => Math.atan2(p.x - e.x, p.z - e.z)
export function visible(map, e, p, headOnly = false) {
  if (map.features?.intersectsDoor?.(e, p)) return false
  const n = Math.ceil(len(e, p) / 0.14)
  const start = elevation(e) + (map.episode === 10 ? 1.58 : map.episode === 11 ? 1.76 : (eyes[map.idx] ?? 1.5))
  const end = elevation(p) + (p.low ? 0.99 : 1.64)
  let head = !map.space?.blocks(e, p, start, end),
    chest = !headOnly && !map.space?.blocks(e, p, start, end - (p.low ? 0.28 : 0.43))
  if (!head && !chest) return false
  for (let j = 1; j < n; j++) {
    const k = j / n,
      x = e.x + (p.x - e.x) * k,
      z = e.z + (p.z - e.z) * k
    const occludes = map.occludes ?? map.collision
    const y = start + (end - start) * k
    if (head && occludes(x, z, y)) head = false
    if (chest && occludes(x, z, y - k * (p.low ? 0.28 : 0.43))) chest = false
    if (!head && !chest) return false
  }
  return true
}
export function senses(g, p) {
  const { idx, enemy: e } = g,
    d = len(e, p)
  // 末层完全靠声音定位。蛾群能感知周围亮源，但不会凭空看见背后的黑暗目标。
  if (idx === 9 || d > 29) return false
  const lit = p.light || p.flash > 0
  if (idx === 7 && lit) return visible(g.map, e, p)
  if (Math.cos(towards(e, p) - e.yaw) < cosines[idx]) return false
  const following = e.pursuing === p.id && !g.brain.heard
  const ranges = [16, 20, 20, 23, 16, lit ? 25 : 3.1, lit ? 26 : 7, 3.45, 12, 0]
  if (g.map.episode === 12) {
    const range = lit ? 27 : streetLit(p, g.state, g.time, CELL) ? 22 : following ? 14 : p.low ? 3.1 : 7
    const fog = !indoors(p, CELL) ? fogPulse(p.x, p.z, g.time) : 0
    return d <= range * (1 - 0.47 * fog) && visible(g.map, e, p)
  }
  if (d > ranges[idx] + (following ? 2 : 0)) return false
  if (idx === 2 && d > 2.1 && p.gait !== 3 && !p.lift && !following) return false
  if (idx === 8 && d >= 2 && sight(p, e) > 0.927 && !following) return false
  if (!following && p.low && !lit && d > 8 && [0, 3, 4].includes(idx)) return false
  return visible(g.map, e, p)
}

// 只有手持灯正对头部且灯束无遮挡才积累恐惧。多人同一时刻亮灯只算一次。
export function dazzle(g, players) {
  const { brain: b, enemy: e, time: t } = g
  if (t < b.coolUntil || t < b.fleeUntil) return
  const sources = players.filter((p) => {
    if (!p.light) return false
    const d = len(p, e)
    if (d > 12 || d < 0.1 || sight(p, e) < 0.95) return false
    const dy = elevation(e) + eyes[1] - elevation(p) - (p.low ? 1 : 1.62)
    return Math.abs(Math.atan2(dy, d) - (p.pitch || 0)) < 0.32 && visible(g.map, e, p, true)
  })
  // 多人交替点亮时允许光束短暂重叠。只有新照到的灯计数，同一帧只取一个。
  const source = sources.find((p) => !b.litBy?.includes(p.id))
  const previous = b.litBy
  b.litBy = sources.map((p) => p.id)
  if (!sources.length) {
    b.unlitSince ??= t
    if (t - b.unlitSince >= 0.1) b.beam = false
    if (t > b.flashUntil) e.fear = 0
    return
  }
  b.unlitSince = null
  if (!source || (b.beam && !previous?.length)) return
  b.beam = true
  if (t < b.nextFlash) return
  b.nextFlash = t + 0.32
  e.fear = (t <= b.flashUntil ? e.fear : 0) + 1
  b.flashUntil = t + 4.2
  e.glareAt = t
  if (e.fear < 3) return
  b.fleeUntil = t + 4.6
  b.coolUntil = t + 12
  b.retreat = 0
  b.ready = b.coolUntil
  b.fright = { x: source.x, z: source.z }
  e.fear = 0
  b.beam = false
  return true
}
