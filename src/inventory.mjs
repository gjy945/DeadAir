import { focusItem, products, validSlot } from '../public/supplies.js'
import { clear, walkable } from '../public/levels.js'

export function setupBag(p, v) {
  const valid =
    Array.isArray(v?.bag) &&
    v.bag.length === 12 &&
    v.bag.every((n) => n === null || (typeof n === 'string' && Object.hasOwn(products, n)))
  p.bag = valid ? [...v.bag] : Array(12).fill(null)
  p.slot = valid && validSlot(v.slot) && v.slot < 3 ? v.slot : 0
  p.taken = valid && Number.isInteger(v.taken) ? v.taken & 0x1fffff : 0
}
export function inventory(g, p, m, item) {
  if (p.hidden != null) return
  const notify = (text, sound = 'gear') => g.say(text, sound, p.id)
  if (m.type === 'pick') {
    const o = item ?? focusItem(g.map, p, g.state)
    if (!o || o.id !== m.pick) return
    const idx = p.bag.indexOf(null)
    if (idx === -1) return notify('背包已满，按 B 整理。', 'lock')
    p.bag[idx] = o.kind
    if (o.owner != null) g.state.drops.splice(g.state.drops.indexOf(o), 1)
    else p.taken |= 1 << o.id
    return notify(
      products[o.kind][0] +
        '　／　' +
        (idx < 3 ? '已拾取' : '已放入背包') +
        (o.kind === 'lamp' ? '　右键开关' : ''),
    )
  }
  if (m.type === 'slot' && validSlot(m.slot) && m.slot < 3) {
    p.slot = m.slot
    if (p.bag[p.slot] !== 'lamp') p.light = false
    return
  }
  if (m.type === 'swap' && validSlot(m.from) && validSlot(m.to)) {
    const a = p.bag
    ;[a[m.from], a[m.to]] = [a[m.to], a[m.from]]
    if (a[p.slot] !== 'lamp') p.light = false
    return
  }
  if (m.type !== 'item') return
  const k = p.bag[p.slot]
  if (!k) return notify('空手　／　F 拾取物品，B 整理背包。', 'click')
  if (k === 'lamp') {
    if (g.idx === 9) return notify('光线被吞没了。按 T 使用回声测距。', 'click')
    p.light = !p.light
    return notify('', 'click')
  }
  if (k === 'water') {
    p.strain = 0
    p.stamina = 1
    p.tired = false
  }
  if (k === 'bar') {
    p.boost = 25
    p.stamina = 1
    p.tired = false
  }
  if (k === 'clicker' || k === 'flare') {
    let at = { x: p.x, z: p.z, baseY: p.baseY || 0 }
    for (let n = 1; n <= 34; n++) {
      const q = { x: p.x - Math.sin(p.yaw) * n * 0.25, z: p.z - Math.cos(p.yaw) * n * 0.25 }
      if (g.map.space) {
        q.baseY = g.map.space.floor(q.x, q.z, at.baseY + 0.215)
        if (Math.abs(q.baseY - at.baseY) > 0.215) break
      }
      if (!walkable(g.map, q.x, q.z, 0.17, !!g.map.l.sewer, q.baseY) || !clear(g.map, p, q)) break
      at = q
    }
    g.state[k === 'flare' ? 'beacon' : 'rattle'] = { ...at, end: g.time + 7 }
  }
  p.bag[p.slot] = null
  notify(
    { water: '喝下杏仁水', bar: '能量棒　／　25 秒自由冲刺', clicker: '发条鸟开始鸣叫', flare: '诱光棒已投出' }[
      k
    ],
    k === 'water' ? 'water' : 'gear',
  )
}
