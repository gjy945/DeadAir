import {
  pressure,
  pressureInRange,
  flow,
  stations,
  spot,
  roomSpawn,
  channel,
  paint,
  goalIndex,
  gap,
  deepHint,
} from '../public/deep.js'
import { lose } from './phenomena.mjs'
const live = (p) => p.ready && !p.out && !p.down
const copy = (p) => ({ x: p.x, z: p.z, baseY: p.baseY })
function predator(pos) {
  return { ...pos, mode: 'patrol', target: 0, yaw: 0, pitch: 0, until: 0 }
}
export function initDeep(g) {
  g.state.deep = {
    time: 0,
    tiny: predator(spot(-168, 14, 157)),
    beast: predator(spot(-26, -313, 4050)),
    oil: null,
    pump: null,
  }
}
export function deepPoint(g) {
  const n = g.state.done.length
  if (n < 2) return roomSpawn
  const a = stations[n - 1]
  return { ...a, z: a.z + 1.74, baseY: n === 2 ? 0 : a.baseY, skiff: n >= 3 && n <= 5, scooter: n >= 6 }
}
export function resetDiver(p, pos) {
  p.descent = p.tar = p.crush = 0
  p.air = 1800
  p.skiff = !!pos.skiff
  p.scooter = !!pos.scooter
}
export function restoreDeep(g, v) {
  if (
    !v?.continuous ||
    v.rev !== 4 ||
    v.level !== 25 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 15 ||
    v.done.some((k, i) => k !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    n = v.done.length,
    q = s.deep
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = n === 15
  q.time = Number.isFinite(v.deep?.time) ? Math.min(1e8, Math.max(0, v.deep.time)) : 0
  const a = deepPoint(g)
  if (n >= 6 && n <= 10) q.tiny = predator({ ...a, x: a.x - 76, baseY: Math.min(-2, a.baseY) })
  if (n >= 11) q.beast = predator({ ...a, x: a.x + 99, baseY: Math.min(-4001, a.baseY) })
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isSafeInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
function mark(g, msg, fx) {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 15
  for (const p of g.players) p.safe = deepPoint(g)
  g.say(msg + ' ' + deepHint(s), fx)
}
export function useDeep(g, p, o) {
  const s = g.state,
    q = s.deep,
    n = s.done.length
  if (o.n !== goalIndex(p, s)) return
  const hint = (text, fx = 'metal') => g.say(text, fx, p.id)
  if (o.n === 1) {
    p.ropeX = p.x
    p.ropeZ = p.z
    p.descent = 1.7
    if (n === 1) mark(g, '绳子扣住了。', 'swish')
    return
  }
  if (o.n === 2) {
    p.skiff = true
    p.baseY = 0
    if (n === 2) mark(g, '缆绳已解开。按 Shift 加快划桨。', 'surf')
    return
  }
  if (o.n === 5) {
    p.skiff = false
    p.scooter = true
    p.air = 1800
    if (n === 5) mark(g, '按 Ctrl 下潜，空格上浮。朝前游时可以低头下潜。', 'surf')
    return
  }
  if (n !== o.n) return
  switch (n) {
    case 0:
      return mark(g, '腰扣锁好了。', 'gear')
    case 3:
      return mark(g, '「失事艇……只拉' + paint[channel(s.nonce)] + '的，另外两个会漏油。」', 'voice')
    case 4:
      if (o.k !== channel(s.nonce)) {
        spill(q, p)
        return hint('浮筒里全是焦油。', 'surf')
      }
      return mark(g, '测深锤上刻着一圈石柱。', 'clank')
    case 6:
      q.tiny.goal = { ...copy(q.tiny), x: q.tiny.x - 95 }
      q.tiny.mode = 'flee'
      q.tiny.until = q.time + 24
      q.tiny.target = 0
      return mark(g, '水下那东西游开了。它怕巨响，遇险时按 G 鸣笛。', 'impact')
    case 7:
      if (p.gait) return hint('先松开方向键，别把绳头冲走。')
      return mark(g, '绳子绷紧了。', 'gear')
    case 8:
      return mark(g, '录音里有人喘着气说「四千米以下，它只追会动的东西」。', 'record')
    case 9:
      for (const a of g.players) if (live(a) && gap(a, o) < 24) a.air = 1800
      return mark(g, '气室接通了。回到这里还能换气。', 'hiss')
    case 10:
      if (p.tar > 0) return hint('手套粘住了，先游出焦油。')
      return mark(g, '网断了。遇到巨影时停住，或按 G 闪光。', 'metal')
    case 11:
      if (p.baseY > o.baseY + 0.4) return hint('到舱底去，插销在下面。')
      q.dropAt = q.time
      return mark(g, '压舱铁掉下去了。', 'slam')
    case 12:
      if (o.k !== 2) return hint('进水了，胶卷粘在一起。', 'page')
      return mark(g, '底片上有一道从山里冒出来的气泡。', 'page')
    case 13: {
      if (q.pump == null) {
        q.pump = q.time
        return g.say('阀开了。到 55% 至 76% 之间，再按 F 关上。', 'hiss')
      }
      const ok = pressureInRange(q)
      q.pump = null
      if (!ok) return g.say('钢索没绷紧，浮囊泄气了。重新充气。', 'hiss')
      q.liftAt = q.time
      return mark(g, '浮囊把钢索从淤泥里提出来了。', 'hiss')
    }
    case 14:
      return mark(g, '石头后面有水声。', 'impact')
    case 15:
      if (s.open) g.evacuate(p)
  }
}
function spill(q, p) {
  q.oil = { ...copy(p), until: q.time + 12 }
  p.tar = 3
}
function approach(map, a, b, step) {
  const d = gap(a, b)
  if (d < 0.001) return
  const k = Math.min(1, step / d)
  a.yaw = Math.atan2(b.x - a.x, b.z - a.z)
  a.pitch = Math.asin(Math.min(1, Math.max(-1, (b.baseY - a.baseY) / d)))
  const x = a.x + (b.x - a.x) * k,
    z = a.z + (b.z - a.z) * k,
    y = a.baseY + (b.baseY - a.baseY) * k
  if (!map.collision(x, a.z, a.baseY)) a.x = x
  if (!map.collision(a.x, z, a.baseY)) a.z = z
  if (!map.collision(a.x, a.z, y)) a.baseY = y
}
const active = (p, dark) =>
  live(p) &&
  !p.immune &&
  !p.skiff &&
  !p.descent &&
  p.baseY < -0.6 &&
  (dark ? p.baseY <= -4000 : p.baseY > -4000)
function hunt(g, a, dark, dt) {
  const q = g.state.deep,
    t = q.time
  const candidates = g.players.filter((p) => active(p, dark)).sort((u, v) => gap(a, u) - gap(a, v))
  const anchor = candidates[0]
  const side = dark ? 1 : -1
  const retreat = (cooldown) => {
    a.mode = 'flee'
    a.previous = 0
    a.target = 0
    a.until = t + cooldown
    a.goal = { ...copy(a), x: a.x + side * 73, z: a.z + 56 }
  }
  if (a.mode === 'flee' && a.until > t) {
    approach(g.map, a, a.goal || { ...a, x: a.x - 51 }, dt * 6.4)
    return
  }
  if (a.mode === 'flee') a.mode = 'patrol'
  const current = candidates.find((p) => a.target === p.id)
  const detected = (p) => p.gait && gap(p, a) < (dark ? 103 : p.gait === 3 ? 98 : 20)
  const seen = current && detected(current) ? current : candidates.find(detected)
  if (
    dark &&
    candidates.some(
      (p) =>
        p.light &&
        gap(p, a) < 35 &&
        (a.baseY - p.baseY) * Math.sin(p.pitch) -
          ((a.x - p.x) * Math.sin(p.yaw) + (a.z - p.z) * Math.cos(p.yaw)) * Math.cos(p.pitch) >
          gap(p, a) * 0.91,
    )
  )
    return retreat(14)
  if (seen) {
    if (a.mode !== 'hunt' || seen.id !== a.target) {
      a.target = seen.id
      a.mode = 'hunt'
      a.since = a.previous === seen.id && t - a.until < 0 ? a.since : t
      a.previous = seen.id
      g.say(
        dark ? '水下有个影子正绕着你转。' : '水下有东西听到了推进器。',
        dark ? 'creak' : 'splash',
        seen.id,
      )
    }
    a.goal = copy(seen)
    a.until = t + 4
    seen.chased = true
    if (dark && t - a.since < 5) {
      const k = (t - a.since) * 0.94
      approach(g.map, a, { ...seen, x: seen.x + 38 * Math.cos(k), z: seen.z + 38 * Math.sin(k) }, dt * 10.5)
    } else approach(g.map, a, seen, dt * (dark ? 10.7 : 8.62))
    if (!dark && gap(a, seen) < 13 && !q.oil) spill(q, seen)
    if (gap(a, seen) < (dark ? 6 : 2) && (!dark || t - a.since >= 5)) {
      lose(g, seen, dark ? '被七层之物拖进了黑水。' : '没躲开小小的长矛。', 'scare')
      retreat(19)
    }
  } else if (a.mode === 'hunt' || a.mode === 'search') {
    a.mode = 'search'
    if (t < a.until) approach(g.map, a, a.goal, dt * 7)
    else retreat(18)
  } else {
    // Patrol along the sounding line. Never move a hunter to the diver's coordinates.
    const n = g.state.done.length
    const next = stations[Math.max(dark ? 11 : 6, Math.min(dark ? 14 : 10, n))]
    const last = stations[next.n - 1]
    const u = anchor
      ? Math.max(
          0,
          Math.min(1, (last.baseY - anchor.baseY) / Math.max(0.01, last.baseY - next.baseY) + 0.043),
        )
      : 0
    const patrol = {
      x: last.x + (next.x - last.x) * u + Math.sin(t * 0.083) * 42,
      z: last.z + (next.z - last.z) * u + Math.cos(t * 0.083) * 42,
      baseY: last.baseY + (next.baseY - last.baseY) * u,
    }
    if (!anchor && dark) patrol.baseY = -4050
    if (!anchor && !dark && n < 6) return
    approach(g.map, a, patrol, dt * (dark ? 8.7 : 7.75))
  }
  a.baseY = dark ? Math.min(-4000, a.baseY) : Math.max(-3999, Math.min(-1, a.baseY))
}
export function deepPulse(g, p) {
  const q = g.state.deep
  if (!p.scooter || p.baseY > 0 || p.descent || p.capacitor > 0 || g.time < g.state.charge) return
  const dark = p.baseY <= -4000,
    a = dark ? q.beast : q.tiny
  p.flash = dark ? 0.36 : 0
  g.state.charge = g.time + 32
  for (const mate of g.players) mate.capacitor = 32
  if (gap(p, a) < (dark ? 125 : 145)) {
    const sign = p.x > a.x ? -1 : 1
    a.mode = 'flee'
    a.previous = 0
    a.target = 0
    a.until = q.time + 23
    a.goal = { ...copy(a), x: a.x + sign * 96, z: a.z + 50 }
  }
  g.say(dark ? '闪光灯放电了。' : '鸣笛声在水里传得很远。', dark ? 'pulse' : 'whine')
}
export function deepTick(g, dt) {
  const s = g.state,
    q = s.deep
  q.time += dt
  if (pressure(q) >= 100) {
    q.pump = null
    g.say('浮囊超压，安全阀打开了。', 'clank')
  }
  if (q.oil?.until < q.time) q.oil = null
  for (const p of g.players) {
    p.chased = false
    if (!live(p)) continue
    p.tar = q.oil && gap(p, q.oil) < 6 ? 2 : Math.max(0, p.tar - dt)
    const refill =
      p.baseY > -0.46 ||
      (!p.gait && flow(p, 16)?.kind === 'air') ||
      (s.done.length >= 10 && gap(p, stations[9]) < 9)
    p.air = refill ? Math.min(1800, p.air + dt * 175) : Math.max(0, p.air - dt * (p.gait === 3 ? 1.24 : 1))
    p.crush = p.baseY < -7000 ? p.crush + dt : Math.max(0, p.crush - dt)
    if (!p.air || p.crush > 36) lose(g, p, p.air ? '沉入了深渊带。' : '用光了最后一口气。', 'fall')
  }
  hunt(g, q.tiny, false, dt)
  hunt(g, q.beast, true, dt)
}
