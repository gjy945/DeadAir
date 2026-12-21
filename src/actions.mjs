import { focusUse, reachGesture } from '../public/interaction.js'
import { focusItem } from '../public/supplies.js'

// F 的效果和伸手动画同时开始。房主在处理按键消息时完成校验，下一条转向消息不会改写目标。
function press(g, p, m) {
  let focus
  if (m.type === 'pick') {
    const item = focusItem(g.map, p, g.state)
    if (!item || item.id !== m.pick) return
    focus = { item, target: 'pick/' + item.id }
  } else {
    focus = focusUse(g.map, p, g.state)
    if (!focus) return
  }
  if (m.target !== undefined && m.target !== focus.target) return
  if (p.lastPress?.target === focus.target && g.time - p.lastPress.at < 0.14) return
  const door = focus.feature
  if (door?.kind === 'ward') {
    // 旧客户端只发送 use。兼容它们同一拍按门的情况，新客户端的开、关意图由 target 区分。
    if (m.target === undefined && g.time - door.lastToggle < 0.14) return
    door.lastToggle = g.time
  }
  p.lastPress = { at: g.time, target: focus.target }
  // 紧急开门可打断还没喝下的水或尚未抛出的诱饵，不会在转身后误用。
  delete p.pending
  p.gesture = { ...reachGesture(g.map, p, focus, g.time), inputId: p.inputId }
  g.input(p, m, focus)
  return true
}

export function request(g, p, m) {
  if (!['use', 'pick', 'item', 'slot', 'redial', 'knock'].includes(m.type)) return g.input(p, m)
  if (m.rescue != null) return
  if (g.phase !== 'play' || g.paused || !p.ready || p.down || p.out || m.level !== g.map.episode) return
  if (m.type === 'use' || m.type === 'pick') return press(g, p, m)
  if (p.pending) return
  let kind = m.type,
    duration,
    contact = 0.54
  if (m.type === 'knock') {
    if (p.hidden != null || p.knockUntil > g.time || p.immune > 0) return
    duration = 0.56
    contact = 0.34
  } else if (m.type === 'redial') {
    if (g.idx !== 0 || g.state.redial == null || g.state.redial !== m.id || p.hidden != null) return
    duration = 0.52
  } else if (m.type === 'slot') {
    duration = 0.34
  } else {
    kind = p.bag[p.slot]
    if (!kind) return g.input(p, m)
    duration = { lamp: 0.24, water: 1.24, bar: 0.92, clicker: 0.68, flare: 0.68 }[kind]
    contact = kind === 'water' || kind === 'bar' ? 0.72 : 0.54
  }
  p.gesture = { kind, at: g.time, duration, contact, held: p.bag[p.slot] }
  p.pending = { at: g.time + duration * contact, m }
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
  if (a.m.type === 'item' && p.bag[p.slot] !== p.gesture?.held) return
  g.input(p, a.m)
}
