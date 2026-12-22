import {
  along,
  place,
  markers,
  shaft,
  forkSide,
  karstHint,
  tide,
  sticky,
  reach,
  axis,
  width,
} from '../public/karst.js'
import { lose } from './phenomena.mjs'
const live = (p) => p.ready && !p.down && !p.out && !p.rappel
const distance = (p, b) => Math.hypot(p.x - b.x, p.z - b.z)
export function initKarst(g) {
  g.state.karst = {
    time: 0,
    moths: [1840, 2030, 2250, 2410].map((d) => ({
      ...place(d),
      home: d,
      mode: 'perch',
      target: 0,
      until: 0,
    })),
  }
}
export function karstPoint(g) {
  const n = g.state.done.length
  if (!n) return place(0)
  if (n === 4) return place(shaft + 5)
  if (n === 3) return place(605, forkSide(g.state.nonce) * 7)
  return place(markers[n - 1].d + 2)
}
export function restoreKarst(g, v) {
  if (
    !v?.continuous ||
    v.rev !== 4 ||
    v.level !== 26 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 10 ||
    v.done.some((k, i) => k !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state
  s.done = v.done.slice()
  s.anchor = s.done.length - 1
  s.open = s.done.length === 10
  s.karst.time = Number.isFinite(v.karst?.time) ? Math.max(0, Math.min(1e8, v.karst.time)) : 0
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isSafeInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
function mark(g, msg, fx) {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 10
  for (const p of g.players) p.safe = karstPoint(g)
  g.say(msg + ' ' + karstHint(s), fx)
}
export function knock(g, p) {
  if (!live(p) || p.capacitor > 0) return
  const s = g.state,
    q = s.karst,
    d = along(p)
  p.capacitor = 2.4
  const fork = Math.abs(d - 513) < 34
  q.echo = { at: q.time, d, side: fork ? forkSide(s.nonce) : 0, x: p.x, z: p.z, baseY: p.baseY }
  if (fork && s.done.length === 1) mark(g, '岩壁后面是空的。', 'grit')
}
export function useKarst(g, p, o) {
  if (!live(p)) return
  const s = g.state,
    q = s.karst,
    n = s.done.length
  if (o.n === 3 && n >= 3 && along(p) < shaft) {
    Object.assign(p, { ropeX: p.x, ropeZ: p.z, ropeY: p.baseY, rappel: 18, gait: 0, vy: 0, lift: 0 })
    if (n === 3) mark(g, '主绳已经固定，后面的人也能下了。', 'gear')
    return
  }
  if (n !== o.n) return
  switch (n) {
    case 0:
      return mark(g, '绳扣还能用。', 'gear')
    case 1:
      return knock(g, p)
    case 2:
      if (o.side !== forkSide(s.nonce)) return g.say('只剩一截烂绳。退回分岔口。', 'grit', p.id)
      return mark(g, '绳子够长。', 'gear')
    case 4:
      if (p.light) return g.say('手电的光晃得看不清电表。', 'hiss', p.id)
      return mark(g, '应急灯亮了。', 'switch')
    case 5:
      return mark(g, '林子里的大灯灭了。', 'clank')
    case 6:
      return mark(g, '「水一退，马上放闸。上次差点把手带进去。」', 'record')
    case 7:
      if (tide(q) >= 0.34) return g.say('水压太大，闸杆扳不动。', 'metal', p.id)
      return mark(g, '上游截住了。', 'water')
    case 8:
      return mark(g, '底片上有一丛发亮的蕨。', 'page')
    case 9:
      return mark(g, '石缝里有风。', 'impact')
    case 10:
      if (s.open) g.evacuate(p)
  }
}
// Always fly through the curving passage. A lost target leaves an actual
// last sighting, never a live reference to the player behind the next bend.
function patrol(g, m, dt) {
  const q = g.state.karst,
    t = q.time,
    d = along(m)
  const seen = g.players
    .filter(
      (p) =>
        live(p) &&
        p.light &&
        Math.abs(along(p) - m.home) < 117 &&
        distance(p, m) < 54 &&
        !g.map.space.blocks(m, p),
    )
    .sort((a, b) => distance(a, m) - distance(b, m))[0]
  if (seen) {
    if (m.mode !== 'hunt') g.say('灯下有东西在扑翅。', 'cry7', seen.id)
    m.target = seen.id
    m.last = { x: seen.x, z: seen.z }
    m.until = t + 4.5
    m.mode = 'hunt'
  }
  if (m.mode === 'hunt' && t > m.until) {
    m.mode = 'return'
    m.target = 0
  }
  const hunt = m.mode === 'hunt'
  const dest = hunt ? m.last : place(m.home + 18 * Math.sin(0.11 * t + m.home), 3 * Math.sin(0.32 * t))
  const travel = Math.min(1, (dt * (hunt ? 6.1 : 2.3)) / Math.max(0.01, distance(dest, m)))
  const next = d + (along(dest) - d) * travel
  const edge = width(next) - 1.5
  const x = axis(next) + Math.max(-edge, Math.min(edge, m.x + (dest.x - m.x) * travel - axis(next)))
  const b = place(next)
  // Curve around the pillar before returning to the centre of the gallery.
  if (g.map.collision(x, b.z, b.baseY)) {
    const step = Math.sign(axis(d) - m.x) * dt * (hunt ? 6.1 : 2.3)
    if (!g.map.collision(m.x + step, m.z, m.baseY)) m.x += step
    else if (!g.map.collision(m.x, b.z, b.baseY)) {
      m.z = b.z
      m.baseY = b.baseY
    }
  } else {
    if (distance(dest, m) > 0.12) m.yaw = Math.atan2(x - m.x, d - next)
    m.x = x
    m.z = b.z
    m.baseY = b.baseY
  }
  if (!hunt && distance(m, dest) < 1) m.mode = 'perch'
  if (!hunt) return
  for (const p of g.players) {
    if (!live(p)) continue
    if (p.id === m.target) p.chased = true
    if (distance(p, m) < 1.12 && !p.immune && !g.map.space.blocks(m, p))
      lose(g, p, '被死亡飞蛾拖进了石缝。', 'fall')
  }
}
export function karstTick(g, dt) {
  const s = g.state,
    q = s.karst
  q.time += dt
  for (const p of g.players) {
    p.chased = false
    if (!live(p)) continue
    const risk = sticky(p) || (reach(p) && s.done.length < 8)
    p.sinking = risk ? (p.sinking || 0) + dt : Math.max(0, (p.sinking || 0) - dt * 2)
    if (p.sinking > 6 && !p.immune) lose(g, p, sticky(p) ? '陷进了焦油坑。' : '被暗河卷走了。', 'fall')
  }
  for (const m of q.moths) patrol(g, m, dt)
}
