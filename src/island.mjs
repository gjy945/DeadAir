import {
  posts,
  tombs,
  tower,
  place,
  angle,
  wrap,
  length,
  period,
  TAU,
  protectedBy,
  inBeam,
  cut,
  detour,
  islandHint,
  missing,
  rhythm,
  compass,
  directions,
} from '../public/island.js'
import { sight } from '../public/levels.js'
import { lose } from './phenomena.mjs'
const alive = (p) => p.ready && !p.out && !p.down
export function initIsland(g) {
  const shades = tombs
    .slice(0, 16)
    .map(({ x, z, baseY }, i) => ({
      x,
      z,
      baseY,
      yaw: Math.atan2(x - posts[(i % 11) + 1].x, z - posts[(i % 11) + 1].z),
      mode: 'idle',
    }))
  g.state.island = {
    time: 0,
    angle: 0.24,
    off: 0,
    gripped: 0,
    ruined: false,
    reply: [],
    music: 0,
    carrier: 0,
    shades,
  }
  g.keepers = shades.map(() => ({ until: 0, stun: 0 }))
}
export function islandPoint(g) {
  const n = g.state.done.length
  if (!n) return g.map.spawn
  const a = posts[n - 1],
    t = angle(a)
  return place(a.x + Math.sin(t) * 1.24, a.z + Math.cos(t) * 1.24)
}
export function restoreIsland(g, v) {
  if (
    !v?.continuous ||
    v.rev !== 4 ||
    v.level !== 24 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 13 ||
    v.done.some((k, i) => k !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    q = s.island,
    c = v.island || {},
    n = v.done.length
  s.done = v.done.slice()
  s.anchor = n - 1
  q.time = Number.isFinite(c.time) ? Math.max(0, Math.min(1e8, c.time)) : 0
  q.angle = Number.isFinite(c.angle) ? wrap(c.angle) : 0.24
  if (n === 6 && Array.isArray(c.reply) && c.reply.length < 3 && c.reply.every((k) => k === 0 || k === 1))
    q.reply = c.reply.slice()
  q.ruined = s.open = n === 13
  if (n === 12) q.off = q.time + 115
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isSafeInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
function mark(g, msg, fx = 'switch') {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  for (const a of g.players) a.safe = islandPoint(g)
  g.say(msg + ' ' + islandHint(s), fx)
}
function release(g, p) {
  const q = g.state.island
  if (p?.pinned) {
    const i = p.pinned - 1
    g.keepers[i] = { stun: q.time + 5, until: 0 }
    q.shades[i].mode = 'idle'
    delete p.pinned
    p.exposure = 0
  }
  q.gripped = 0
}
export function useIsland(g, p, o) {
  const s = g.state,
    q = s.island,
    n = s.done.length,
    k = o.k
  const hint = (msg, fx = 'switch') => g.say(msg, fx, p.id)
  if (p.pinned && q.gripped === p.id && o.n === -1) {
    release(g, p)
    p.immune = Math.max(p.immune, 2.1)
    return hint('手松了，快跑！', 'swish')
  }
  if (o.n !== n) return
  if (n === 13) {
    if (s.open) g.evacuate(p)
    return
  }
  const holder = g.players.find((a) => alive(a) && a.id === q.carrier)
  if (holder && holder !== p && length(p, holder) > 15) return hint('电台在' + holder.name + '手里，等他靠近。')
  q.carrier = p.id
  switch (n) {
    case 0:
      return mark(g, '电台里反复在说「救救他们」。', 'voice')
    case 1:
      if (sight(p, tower) < 0.982) return hint('朝白塔瞄准。')
      if (inBeam(q, p)) return hint('先避开光束。')
      return mark(g, '炮弹打碎了塔边一块石碑。', 'impact')
    case 2:
      if (k !== missing(s.nonce)) return hint('这块牌子背后没有编号。', 'metal')
      return mark(g, '牌子背面有气泵的编号。', 'gear')
    case 3:
      return mark(g, '气压表动了，北边有铁链声。', 'metal')
    case 4:
      if (!p.low) return hint('断销在链条下面。')
      return mark(g, '锚链沉下去了，船尾浮了起来。', 'surf')
    case 5:
      p.scopeUntil = q.time + 2
      if (sight(p, posts[0]) < 0.992 || Math.abs(p.pitch) > 0.31) return hint('找南面那艘沉船。')
      return mark(g, '船尾挂着一面求救旗。', 'air')
    case 6:
      if (q.keyAt > q.time) return
      q.keyAt = q.time + 0.135
      q.reply.push(k)
      if (q.reply.length < 3) return g.say(k ? '长。' : '短。', 'clank')
      {
        const code = rhythm(s.nonce),
          ok = q.reply.every((x, i) => x === code[i])
        q.reply = []
        if (!ok) return g.say('没收到回应。再看一轮灯号。', 'hiss')
        return mark(g, '有人敲了三下石头。', 'record')
      }
    case 7:
      if (p.light || p.gait) return hint('关灯，站着别动。')
      return mark(g, '墓碑上刻着「' + directions[compass(s.nonce)] + '」。', 'clank')
    case 8:
      if (k !== compass(s.nonce))
        return hint('线没通。碑上刻的是「' + directions[compass(s.nonce)] + '」。', 'hiss')
      return mark(g, '录音机的指示灯亮了。', 'gear')
    case 9:
      if (q.music <= q.time) {
        q.music = q.time + 48
        g.say('磁带开始放了。退到八米以外，别出声。', 'record')
      }
      return
    case 10:
      if (!protectedBy(g.map, p)) return hint('蹲在石墙的阴影里。')
      return mark(g, '骨头下压着半截烧焦的铜线。', 'grit')
    case 11:
      if (!q.armed) {
        q.armed = true
        g.say('电索接上了。躲在墙后等灯光扫过。', 'gear')
      }
      return
    case 12:
      if (q.off <= q.time) return hint('接地线过热，等塔灯再扫过引雷杆。')
      release(
        g,
        g.players.find((a) => a.id === q.gripped),
      )
      q.ruined = s.open = true
      q.off = 0
      q.fall = q.time
      for (const a of g.players) {
        a.chased = false
        a.exposure = 0
      }
      return mark(g, '心跳停了。', 'slam')
  }
}
function haunt(g, a, i, people, dt) {
  const s = g.state,
    q = s.island,
    b = g.keepers[i],
    t = q.time
  if (b.stun > t || (q.gripped && people.some((p) => p.pinned === i + 1))) return
  const lure = q.music > t && length(a, posts[9]) < 80
  const click = s.beacon?.end > g.time && length(a, s.beacon) < 24
  let victim,
    best = Infinity
  if (!lure && !click)
    for (const p of people) {
      const d = length(a, p)
      if (d >= best || p.immune > 0 || d > 42 || length(p, posts[0]) < 14 || p.pinned) continue
      const seen =
        d < (p.light ? 42 : p.low ? 14 : 30) &&
        sight(a, p) > 0.15 &&
        !g.map.around(a.x, a.z).some((w) => w.height > 1.45 && cut(w, a, p))
      if (!seen && !(p.gait === 3 && d < 18)) continue
      if (seen && d < 10 && p.light && sight(p, a) > 0.971 && !(b.dazzled > t)) {
        b.stun = t + 2.8
        b.dazzled = t + 12
        b.until = 0
        a.mode = 'idle'
        return
      }
      best = d
      victim = p
    }
  if (victim) {
    b.last = place(victim.x, victim.z)
    b.until = t + 4.2
    victim.chased = true
    if (best < 1.12 && !q.gripped && !g.map.around(a.x, a.z).some((w) => cut(w, a, victim))) {
      victim.pinned = i + 1
      victim.gait = 0
      q.gripped = victim.id
      q.lock = t + 3.55
      a.mode = 'grip'
      g.say(victim.name + '被抓住了！按 F 挣脱。', 'cry11')
      return
    }
  }
  const hunting = !lure && !click && b.until > t
  const target = lure ? posts[9] : click ? s.beacon : hunting ? b.last : tombs[i]
  if (length(a, target) < 0.55) {
    a.mode = 'idle'
    if (lure && people.every((p) => length(p, posts[9]) > 8) && s.done.length === 9) {
      q.music = 0
      b.stun = t + 9
      mark(g, '它伏在了录音机上。花圃那边安静了。', 'creak')
    }
    return
  }
  a.mode = hunting ? 'hunt' : 'walk'
  const dest = detour(g.map, a, target)
  const yaw = Math.atan2(a.x - dest.x, a.z - dest.z)
  a.yaw = wrap(a.yaw + Math.max(-dt * 4.3, Math.min(dt * 4.3, wrap(yaw - a.yaw))))
  const step = dt * (hunting ? 2.15 : lure ? 1.66 : 1.02)
  const x = a.x - step * Math.sin(yaw),
    z = a.z - step * Math.cos(yaw)
  if (g.map.space.fits(x, z, a.baseY, 0.24)) Object.assign(a, place(x, z))
}
export function islandTick(g, dt) {
  const s = g.state,
    q = s.island
  q.time += dt
  if (q.ruined) return
  const people = g.players.filter(alive)
  for (const p of people) p.chased = false
  if (q.gripped) {
    const p = people.find((a) => a.id === q.gripped)
    if (!p || !p.pinned) release(g, p)
    else {
      q.angle = wrap(
        q.angle + wrap(angle(p) - q.angle) * Math.min(1, dt / Math.max(0.1, q.lock - q.time - 0.6)),
      )
      if (q.time >= q.lock) {
        if (q.time >= q.off) lose(g, p, '被塔灯照到了。', 'scare')
        release(g, p)
      }
    }
  } else q.angle = wrap(q.angle + (TAU * dt) / period)
  if ((q.armed || s.done.length === 12) && inBeam(q, posts[11])) {
    q.off = q.time + 115
    q.armed = false
    if (s.done.length === 11) mark(g, '引雷杆烧断了灯丝。', 'impact')
    else g.say('灯又灭了，快去塔下。', 'impact')
  }
  for (const p of people) {
    const lit = !p.pinned && inBeam(q, p) && !protectedBy(g.map, p)
    p.exposure = lit ? (p.exposure || 0) + dt : Math.max(0, (p.exposure || 0) - dt * 3)
    if (p.exposure > 0.67) lose(g, p, '没能躲过塔灯。', 'scare')
  }
  if (s.done.length >= 2) q.shades.forEach((a, i) => haunt(g, a, i, people, dt))
}
