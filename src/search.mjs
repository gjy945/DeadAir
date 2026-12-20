import { clear, flood, len, point, path } from '../public/levels.js'
import { pose } from './instinct.mjs'
import { endPursuit } from './pace.mjs'

// 只从追兵可达的格子里选。离开搜查点时朝远处走，不读取躲藏者的坐标。
export function patrol(g, retreat = false) {
  const { map, enemy: e, brain: b } = g
  const { count } = flood(map, e, null, true, retreat ? 15 : 12)
  const choices = []
  let far = e
  for (let k = 1; k < count; k++) {
    const cell = map.search.queue[k]
    const q = point(cell % map.w, Math.floor(cell / map.w))
    if (len(q, e) > len(far, e)) far = q
    if (len(q, e) > (retreat ? 16 : 9) && (!b.avoid || g.time > b.avoid.until || len(q, b.avoid) > 14))
      choices.push(q)
  }
  g.patrol = choices[Math.floor(Math.random() * choices.length)] || { x: far.x, z: far.z }
  g.patrolUntil = g.time + 26
  g.repath = 0
}
export function rememberTarget(g, p, heard = false) {
  const { enemy: e, brain: b } = g
  if (!g.huntTime || b.inspectUntil || e.pursuing !== p.id) g.repath = 0
  g.target = { x: p.x, z: p.z }
  b.inspectUntil = 0
  b.heard = heard
  b.stuck = 0
  e.pursuing = p.id
  g.huntTime = heard ? 9.5 : 5
}
// 设备继电器和卷闸的响动沿管线传递。只采样操作发生的瞬间，离开后声源不会移动。
export function mechanism(g, p, at) {
  if (!p || p.hidden != null || p.down || p.out) return
  for (const actor of [g, ...g.echoes]) {
    if (actor.spareUntil > g.time || actor.sleep > 0 || (actor.enemy.mode === 'hunt' && !actor.brain.heard))
      continue
    if (actor.focus && actor.focus !== p.id && len(actor.enemy, at) > 18) continue
    rememberTarget(actor, { id: p.id, x: at.x, z: at.z }, true)
    actor.repath = 0
  }
}
export function listen(g, others) {
  const { enemy: e, brain: b } = g
  if (g.time < (b.listenAt || 0)) return
  b.listenAt = g.time + 0.45
  const p = others.find((p) => p.gait === 3 && len(e, p) < 17)
  if (!p) return
  const route = path(g.map, e, p, true)
  if (!route || route.length > 9) return
  rememberTarget(g, p, true)
  g.repath = 0
  b.listenAt = g.time + 1.5
}
export function depart(g) {
  const { brain: b, enemy: e } = g
  if (b.hunted) endPursuit(g)
  b.avoid = { x: e.x, z: e.z, until: g.time + 20 }
  b.inspectUntil = 0
  b.heard = false
  b.sighted = false
  b.vocalTarget = null
  g.huntTime = 0
  g.target = null
  e.pursuing = null
  g.route = []
  patrol(g, true)
}
// 先抵达，再开始计时。暂时无法到达时搜索最后走通的位置。
export function investigate(g, dt) {
  const { brain: b, enemy: e, time: t, target } = g
  b.grasp = b.swarm = e.reach = 0
  if (g.huntTime > 0 && target) {
    const close = len(e, target) < 0.76 && clear(g.map, e, target)
    if (!b.inspectUntil && (close || b.stuck > 1.15)) {
      b.inspectUntil = t + 3 + Math.random() * 2
      g.route = []
    }
    if (!b.inspectUntil) {
      e.mode = b.heard && len(e, target) > 21 ? 'walk' : 'hunt'
      pose(g, 'track')
      return { speed: 0.98, dest: target, tracking: true }
    }
    if (t < b.inspectUntil) {
      e.mode = 'search'
      pose(g, 'listen')
      e.yaw += Math.cos((b.inspectUntil - t) * 2.25) * dt * 2.45
      return { hold: true }
    }
    depart(g)
  }
  if (!g.patrol || len(e, g.patrol) < 1 || g.time > g.patrolUntil) patrol(g)
  pose(g, 'wander')
  e.mode = 'walk'
  return { speed: 1, dest: g.patrol }
}
