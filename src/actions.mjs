import { near, rescueCandidate } from '../public/levels.js'
import { focusItem } from '../public/supplies.js'

// 网络操作先安排动作，在手接触目标的那一帧再次检查位置、物品和队友状态。
export function request(g, p, m) {
  if (!['use', 'pick', 'item', 'slot', 'redial', 'knock'].includes(m.type)) return g.input(p, m)
  if (g.phase !== 'play' || g.paused || !p.ready || p.down || p.out || m.level !== g.map.episode || p.pending)
    return
  const id = near(g.map, p)?.id
  let kind = m.type,
    duration = 0.46,
    contact = 0.54
  if (m.type === 'knock') {
    if (p.hidden != null || p.knockUntil > g.time || p.immune > 0) return
    duration = 0.56
    contact = 0.34
  } else if (m.type === 'redial') {
    if (g.idx !== 0 || g.state.redial == null || g.state.redial !== m.id || p.hidden != null) return
    duration = 0.52
  } else if (m.type === 'pick') {
    if (focusItem(g.map, p, g.state)?.id !== m.pick) return
    duration = 0.62
  } else if (m.type === 'slot') {
    duration = 0.34
  } else if (m.type === 'item') {
    kind = p.bag[p.slot]
    if (!kind) return g.input(p, m)
    duration = { lamp: 0.24, water: 1.24, bar: 0.92, clicker: 0.68, flare: 0.68 }[kind]
    contact = kind === 'water' || kind === 'bar' ? 0.72 : 0.54
  } else if (m.rescue != null) {
    if (!rescueCandidate(g.map, g.players, p, m.rescue)) return
    kind = 'rescue'
    duration = 0.85
  } else {
    const obj = g.map.items[id]
    const type = g.map.zones[obj?.sector]?.task.type
    if (type === 'knock' || type === 'tide' || type === 'bleach') {
      duration = 0.25
      contact = 0.38
    }
    if (obj?.kind === 'phone' || type === 'ring') {
      kind = 'phone'
      duration = 0.74
    }
  }
  p.gesture = { kind, at: g.time, duration, contact, held: p.bag[p.slot] }
  const feature = g.map.features.interact(p)
  p.pending = {
    at: g.time + duration * contact,
    m,
    id,
    stage: g.state.stage,
    feature: feature?.id,
    wasOpen: feature?.kind === 'ward' ? g.state.doors.includes(feature.number) : undefined,
  }
}
export function actionTick(g, p) {
  if (p.down || p.out) {
    delete p.gesture
    delete p.pending
    return
  }
  const a = p.pending
  if (p.gesture && g.time > p.gesture.at + p.gesture.duration) delete p.gesture
  if (!a || a.at > g.time) return
  delete p.pending
  if (
    a.m.type === 'use' &&
    a.m.rescue == null &&
    (a.stage !== g.state.stage ||
      near(g.map, p)?.id !== a.id ||
      (a.id == null && g.map.features.interact(p)?.id !== a.feature))
  )
    return
  // 两名队员同时伸手时，后到的动作不能把前一人刚打开的门反锁。
  if (
    a.m.type === 'use' &&
    a.id == null &&
    a.m.rescue == null &&
    a.wasOpen != null &&
    a.wasOpen !== g.state.doors.includes(g.map.features.list[a.feature].number)
  )
    return
  if (a.m.type === 'item' && p.bag[p.slot] !== p.gesture?.held) return
  g.input(p, a.m)
}
