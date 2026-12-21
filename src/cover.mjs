import { CELL, len, path, sight, clear } from '../public/levels.js'
import { rememberTarget, straight } from './search.mjs'
import { visible } from './perception.mjs'

// 已经追上的人不能靠队友来回走位让怪物原地掉头。新发现时优先补上没人追的队员。
export function acquire(g, others, detected) {
  const e = g.enemy,
    pack = g.owner || g
  const cover = g.brain.cover
  if (cover && cover.until > g.time) {
    const near = others.find((p) => len(e, p) < 1.65 && detected(p))
    const caller = others.find((p) => p.id === cover.id && detected(p))
    if (!near && !caller) return
    g.brain.cover = null
    return near || caller
  }
  g.brain.cover = null
  const current = others.find((p) => p.id === e.pursuing)
  if (current && detected(current)) return current
  const first = others.find(detected)
  if (!first || others.length < 2 || len(e, first) < 2.2) return first
  const busy = (p) =>
    [pack, ...pack.echoes].some(
      (a) => a !== g && a.enemy.active && a.enemy.mode === 'hunt' && a.enemy.pursuing === p.id,
    )
  if (!busy(first)) return first
  return others.find((p) => p !== first && len(e, p) < len(e, first) + 5 && !busy(p) && detected(p)) || first
}

// 只利用相邻两帧中实际看见的移动；拦截点不能改写最后目击位置。
export function intercept(g, p, plan) {
  const { brain: b, enemy: e, map } = g
  if (
    !p ||
    plan.hold ||
    plan.catch ||
    !b.velocity ||
    plan.dest !== g.target ||
    !['wire', 'gallop', 'wake', 'axle', 'tumble', 'ash', 'chase', 'mask'].includes(e.intent)
  )
    return
  const d = len(e, p)
  if (d < 2.1 || d > 16 || Math.abs(b.velocity.x * (p.z - e.z) - b.velocity.z * (p.x - e.x)) / d < 0.8) return
  const lead = Math.min(0.34, (d - 1.6) * 0.072, 1.52 / Math.hypot(b.velocity.x, b.velocity.z))
  const q = { x: p.x + lead * b.velocity.x, z: p.z + lead * b.velocity.z }
  if (straight(map, p, q) && straight(map, e, q)) plan.dest = q
}

// 只记下标记时的坐标，后续不广播怪物移动轨迹。
export function spot(g, p) {
  if (p.hidden != null) return
  return [g, ...g.echoes]
    .map((a) => a.enemy)
    .filter(
      (e) =>
        e.active &&
        len(p, e) < 20 &&
        sight(p, e) > 0.956 &&
        Math.abs(p.pitch) < 0.66 &&
        visible(g.map, e, p, true),
    )
    .sort((a, b) => len(p, a) - len(p, b))[0]
}

export function knock(g, p) {
  if (p.hidden != null || p.knockUntil > g.time || p.immune > 0) return
  p.knockUntil = g.time + 12
  // 把一次敲击附在发声点上。队友播放同一事件，不能由客户端指定坐标或目标。
  p.knock = { x: p.x, z: p.z, at: g.time, baseY: p.baseY || 0 }
  if (g.map.shaft) {
    // 上下层的平面坐标可能相同，先排除隔板，再交给楼梯的追踪记忆。
    g.state.rattle = { ...p.knock, caller: p.id, end: g.time + 1.65 }
    return
  }
  if ([5, 7, 8].includes(g.idx)) return
  let choice,
    best = Infinity
  for (const a of [g, ...g.echoes]) {
    const { enemy: e, brain: b } = a,
      d = len(e, p)
    if (
      !e.active ||
      a.sleep > 0 ||
      a.gasp > 0 ||
      d > 16 ||
      b.withdraw ||
      b.fleeUntil > g.time ||
      b.dive ||
      b.grasp ||
      b.brake > g.time ||
      b.retreat > g.time ||
      b.rest > g.time ||
      b.ignoreKnock > g.time ||
      ['answer', 'distracted', 'lure'].includes(e.intent)
    )
      continue
    const victim = g.players.find((q) => q.id === e.pursuing)
    if (victim && !b.heard && a.huntTime && (victim === p || (len(e, victim) < 2.8 && clear(g.map, e, victim))))
      continue
    const route = path(g.map, e, p, true)
    if (!route || route.length * CELL > 16 + CELL) continue
    const cost = d + (victim && victim !== p && e.mode === 'hunt' ? 0 : 16)
    if (cost < best) {
      choice = a
      best = cost
    }
  }
  if (!choice) return
  const b = choice.brain
  rememberTarget(choice, p, true)
  b.cover = { id: p.id, until: g.time + 1.65 }
  b.listenAt = b.cover.until
  b.ignoreKnock = g.time + 7
  b.vocalTarget = null
  if (g.idx === 6) b.rage = g.time + 4.8
  choice.repath = 0
  choice.route = []
  p.knock.drew = true
}
