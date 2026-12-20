import { len, clear } from '../public/levels.js'

// 只在脱离追逐后给同一名玩家留空档。倒地、重连和跨层不继承其他人的计时。
export function respite(g, p, seconds) {
  const room = g.owner || g
  room.rest.set(p.id, Math.max(room.rest.get(p.id) || 0, g.time + seconds))
}
export function comfortable(g, p) {
  const until = g.rest.get(p.id) || 0
  if (g.time >= until) return false
  // 主动贴身、跑出声响或打开强光，仍然会招惹相应实体。
  return (
    len(p, g.enemy) > 3.6 && p.gait !== 3 && g.alert <= 0 && !([6, 7].includes(g.idx) && (p.light || p.flash))
  )
}
export function nearbyHunt(g, p, range = 15) {
  return [g, ...g.echoes].some(
    (a) => a.enemy.active && a.enemy.mode === 'hunt' && len(a.enemy, p) < range && clear(g.map, p, a.enemy),
  )
}
export function startBench(g, p, o) {
  const key = o.id + '-' + p.id
  if (g.openedBenches.has(key)) return
  g.openedBenches.add(key)
  // 不能用开关面板消除追逐。每张工作台只给第一次安全开台留读题时间。
  if (!nearbyHunt(g, p, 24)) {
    g.reading.set(p.id, g.time + 12)
    respite(g, p, 12)
  }
}
export function endPursuit(g) {
  const id = g.brain.hunted
  g.brain.hunted = null
  const p = g.players.find((p) => p.id === id)
  if (!p || p.down || p.out) return
  respite(g, p, 20)
  g.patrol = null
  g.repath = 0
}
