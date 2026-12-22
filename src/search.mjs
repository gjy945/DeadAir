import { roadAt } from '../public/villas.js'
import { separation } from '../public/strata.js'
import { bodyFits, passage } from '../public/pursuit-space.js'
import { CELL, center, tile, clear, flood, len, point, path } from '../public/levels.js'
import { towards } from './perception.mjs'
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
    if (map.space && !bodyFits(map, q.x, q.z)) continue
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
  const delta = g.time - b.lastSeen
  if (!heard && g.target && e.pursuing === p.id && !b.heard && delta > 0 && delta < 0.18) {
    const dist = len(g.target, p)
    if (dist > 0.004 && dist < 6.5 * delta) {
      const mix = b.velocity ? 0.58 : 1
      b.velocity = {
        x: (1 - mix) * (b.velocity?.x || 0) + (mix * (p.x - g.target.x)) / delta,
        z: (1 - mix) * (b.velocity?.z || 0) + (mix * (p.z - g.target.z)) / delta,
      }
      b.heading = towards(g.target, p)
      b.moved = g.time
    } else if (dist > 0.004 || g.time - b.moved > 0.14) {
      b.velocity = b.heading = null
    }
  } else b.velocity = b.heading = null
  if (!heard) b.lastSeen = g.time
  b.searchYaw = null
  g.target = { x: p.x, z: p.z, ...(p.baseY && { baseY: p.baseY }) }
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
    if (
      (g.state.film && len(actor.enemy,at) > (at.task === 'call' ? 160 : 70)) ||
      actor.brain.fleeUntil > g.time ||
      actor.brain.cover?.until > g.time ||
      actor.spareUntil > g.time ||
      actor.sleep > 0 ||
      (actor.enemy.mode === 'hunt' && !actor.brain.heard)
    )
      continue
    if (actor.focus && actor.focus !== p.id && len(actor.enemy, at) > 18) continue
    rememberTarget(actor, { id: p.id, x: at.x, z: at.z }, true)
    actor.repath = 0
  }
}
// 只在可达的声程内采样脚步。声音可以从背后传来，但不能授予视野或隔墙命中。
export function listen(g, others) {
  const { enemy: e, brain: b, idx, time: t } = g
  if (t < (b.listenAt || 0)) return
  b.listenAt = t + 0.16
  for (const p of others) {
    const loud = p.gait === 3 || p.lift > 0
    const range =
      g.map.episode === 12
        ? roadAt(p, CELL)
          ? loud
            ? 26
            : p.gait === 2
              ? 13
              : 0
          : loud
            ? 13
            : p.gait === 2
              ? 4
              : 0
        : idx === 9
          ? loud
            ? 23
            : p.gait === 2
              ? 15
              : 0
          : idx === 2
            ? loud
              ? 20
              : 0
            : loud
              ? [17, 20, 20, 12, 16, 8, 18, 0, 5, 23][idx]
              : p.gait === 2
                ? [7, 7, 0, 0, 5, 0, 0, 0, 0, 15][idx]
                : 0
    if (!range || len(e, p) > range || (idx === 2 && !clear(g.map, e, p))) continue
    const route = path(g.map, e, p, true)
    if (!route) continue
    const travelled = g.map.space
      ? route.reduce((d, q, i) => d + separation(i ? route[i - 1] : e, q), 0)
      : route.length * CELL
    if (travelled > range + CELL) continue
    if (g.huntTime && e.pursuing !== p.id && t - b.lastSeen < 1.2) continue
    rememberTarget(g, p, true)
    if (idx === 6 && loud) b.rage = t + 4.8
    b.listenAt = t + (idx === 9 ? 0.22 : loud ? 0.58 : 0.95)
    return
  }
}
// 从附近可达格中选一条真正远离灯光的路线，避免向墙面倒退。
export function flee(g) {
  const { map, brain: b, enemy: e } = g
  const { count } = flood(map, e, null, true, 10)
  let best = e,
    score = -Infinity
  for (let i = 1; i < count; i++) {
    const k = map.search.queue[i],
      q = point(k % map.w, Math.floor(k / map.w))
    const value = len(q, b.fright) - 0.4 * Math.abs(len(q, e) - 14)
    if (value > score && bodyFits(map, q.x, q.z)) {
      score = value
      best = q
    }
  }
  b.escape = { x: best.x, z: best.z }
  g.repath = 0
  g.route = []
}
export function depart(g) {
  const { brain: b, enemy: e } = g
  if (b.hunted) endPursuit(g)
  b.avoid = { x: e.x, z: e.z, until: g.time + 20 }
  b.inspectUntil = 0
  b.heard = false
  b.vocalTarget = null
  g.huntTime = 0
  g.target = null
  e.pursuing = null
  delete e.cryTarget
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
      b.searchYaw = b.heading ?? e.yaw
      b.arrived = t
      // 只沿最后看见的行进方向再探一小步，检查身侧盲区。不读取躲藏中的玩家位置。
      b.peek = null
      if (!b.heard && b.heading != null && close && g.idx !== 9) {
        for (const reach of [1.35, 0.8]) {
          const q = { x: target.x + Math.sin(b.heading) * reach, z: target.z + Math.cos(b.heading) * reach }
          if (straight(g.map, e, q)) {
            b.peek = q
            break
          }
        }
      }
      g.route = []
    }
    if (!b.inspectUntil) {
      e.mode = b.heard && len(e, target) > 21 ? 'walk' : 'hunt'
      pose(g, 'track')
      // 拐角消失后继续按原本的追逐速度赶到最后一眼的位置。
      const speed = b.heard ? 0.98 : [1.52, 1.24, 1.11, 0.88, 1.21, 1.02, 1.03, 1.06, 1.05, 1.11][g.idx]
      return { speed, dest: target, tracking: true }
    }
    if (t < b.inspectUntil) {
      e.mode = 'search'
      pose(g, 'listen')
      if (b.peek && t - b.arrived < 1.26 && len(e, b.peek) > 0.1 && straight(g.map, e, b.peek)) {
        return { dest: b.peek, speed: 0.39 }
      }
      const da = b.searchYaw + Math.sin((t - b.arrived) * 2.16) * 1.62 - e.yaw
      e.yaw += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 7)
      return { hold: true }
    }
    depart(g)
  }
  if (!g.patrol || len(e, g.patrol) < 1 || g.time > g.patrolUntil) patrol(g)
  pose(g, 'wander')
  e.mode = 'walk'
  return { speed: 1, dest: g.patrol }
}

// 穿过的每个格子都要能进。射线恰好压住墙角时，禁止从两堵墙的交点挤过去。
export function straight(map, a, b) {
  let x = tile(a.x),
    z = tile(a.z)
  const endX = tile(b.x),
    endZ = tile(b.z)
  const dx = b.x - a.x,
    dz = b.z - a.z,
    sx = Math.sign(dx),
    sz = Math.sign(dz)
  const stepX = dx ? CELL / Math.abs(dx) : Infinity,
    stepZ = dz ? CELL / Math.abs(dz) : Infinity
  let tx = dx ? ((x + (sx > 0 ? 1 : 0)) * CELL - a.x) / dx : Infinity
  let tz = dz ? ((z + (sz > 0 ? 1 : 0)) * CELL - a.z) / dz : Infinity
  const blocked = (i, j) => {
    if (map.features.closed[j * map.w + i]) return true
    if (!map.wall(i, j)) return false
    // 柱心不可达，但柱子没有占满整格。只拒绝和柱身相交的线段，给落在柱脚的诱饵留通道。
    if (map.at?.(i, j) !== 'P') return true
    const r = (map.idx === 3 ? 0.525 : 0.635) + 0.16
    const cx = center(i) - a.x,
      cz = center(j) - a.z
    if ((!dx && Math.abs(cx) > r) || (!dz && Math.abs(cz) > r)) return false
    const enter = Math.max(0, dx ? (cx - sx * r) / dx : 0, dz ? (cz - sz * r) / dz : 0)
    const leave = Math.min(1, dx ? (cx + sx * r) / dx : 1, dz ? (cz + sz * r) / dz : 1)
    return enter <= leave
  }
  if (map.at?.(x, z) === 'P' && blocked(x, z)) return false
  while (x !== endX || z !== endZ) {
    if (x !== endX && z !== endZ && Math.abs(tx - tz) < 1e-8) {
      if (blocked(x + sx, z) || blocked(x, z + sz)) return false
      x += sx
      z += sz
      tx += stepX
      tz += stepZ
    } else if (z === endZ || (x !== endX && tx < tz)) {
      x += sx
      tx += stepX
    } else {
      z += sz
      tz += stepZ
    }
    if (blocked(x, z)) return false
  }
  return passage(map, a, b)
}

// 无障碍时每个模拟步直取当前位置。转角用四邻域最短路，跳过已经能直达的中间格。
export function waypoint(g, dest, dt) {
  const { enemy: e, map, brain: b } = g
  // 诱饵贴在柱脚、玩家站在桌面时，身体中心无法覆盖目标。
  // 找到同侧可站立的接触点，仍按全半径寻路，不允许隔墙攻击。
  if (!bodyFits(map, dest.x, dest.z, undefined, dest.baseY)) {
    const yaw = Math.atan2(e.z - dest.z, e.x - dest.x)
    let approach = null
    for (let radius = 0.12; radius < 1.96 && !approach; radius += 0.105) {
      for (let k = 0; k < 16; k++) {
        const angle = yaw + (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI) / 8
        const q = {
          x: dest.x + radius * Math.cos(angle),
          z: dest.z + radius * Math.sin(angle),
          baseY: dest.baseY,
        }
        if (bodyFits(map, q.x, q.z, undefined, q.baseY) && clear(map, q, dest)) {
          approach = q
          break
        }
      }
    }
    if (approach) dest = approach
  }
  if (straight(map, e, dest)) {
    g.route.length = 0
    g.repath = 0
    return dest
  }
  g.repath -= dt
  const cell =
    tile(dest.z) * map.w + tile(dest.x) + (map.space ? Math.round((dest.baseY || 0) * 2) * map.w * map.h : 0)
  if (
    g.repath <= 0 ||
    b.routeEnd !== cell ||
    b.routeStage !== map.getStage() ||
    (g.route.length && !straight(map, e, g.route[0]))
  ) {
    const next = path(map, e, dest, true)
    // 柱旁不足以容纳一个格心时，沿仍然畅通的上一段走出窄边。
    if (next || b.routeEnd !== cell || !g.route.length || !straight(map, e, g.route[0])) g.route = next || []
    b.routeEnd = cell
    b.routeStage = map.getStage()
    g.repath = g.huntTime > 0 ? 0.22 : 1.32
  }
  while (g.route.length && separation(e, g.route[0]) < 0.12) g.route.shift()
  for (let i = Math.min(12, g.route.length - 1); i > 0; i--) {
    if (straight(map, e, g.route[i])) {
      g.route.splice(0, i)
      break
    }
  }
  return g.route[0]
}
