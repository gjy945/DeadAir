import {
  stations,
  dist,
  footing,
  bridgeY,
  bridge,
  onBridge,
  channel,
  pocket,
  peak,
  protectedRock,
  inSlide,
  tent,
  weatherAt,
  summitHint,
  iceGate,
  openLane,
} from '../public/summit.js'
import { sight } from '../public/levels.js'
import { lose } from './phenomena.mjs'

export function initSummit(g) {
  g.state.summit = {
    time: 0,
    rev: 0,
    carrier: 0,
    slide: -1,
    dial: 144,
    braced: false,
    dog: null,
    disturbed: false,
  }
}
export function summitPoint(g) {
  const n = g.state.done.length,
    a = stations[Math.max(0, n - 1)]
  const x = n === 4 ? 427 : n === 6 ? 510 : a.x,
    z = n === 6 ? 1241 : a.z + (n ? 5 : 7)
  return { x, z, baseY: footing(x, z) }
}
export function restoreSummit(g, save) {
  if (
    !save?.continuous ||
    save.level !== 20 ||
    save.rev !== 4 ||
    !Array.isArray(save.done) ||
    save.done.length > 8 ||
    save.done.some((n, i) => n !== i + 1) ||
    !Number.isInteger(save.nonce) ||
    save.nonce < 0 ||
    save.nonce > 0xffffffff
  )
    return
  g.reseed(save.nonce)
  const s = g.state,
    q = s.summit,
    v = save.summit
  s.done = save.done.slice()
  s.anchor = s.done.length - 1
  s.open = s.done.length === 8
  g.elapsed = Number.isFinite(save.elapsed) ? Math.max(0, save.elapsed) : 0
  g.deaths = Number.isInteger(save.deaths) ? Math.max(0, save.deaths) : 0
  q.time = Number.isFinite(v?.time) ? Math.max(0, Math.min(1e8, v.time)) : g.elapsed
  q.disturbed = !!v?.disturbed
  if (s.done.length === 7 && Number.isInteger(v?.dial) && v.dial >= 140 && v.dial <= 148) q.dial = v.dial
}
function advance(g, p, text, sound = 'switch') {
  const s = g.state,
    q = s.summit
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 8
  q.carrier = p?.id || 0
  for (const player of g.players) player.safe = summitPoint(g)
  g.say(text + ' ' + summitHint(s), sound)
}
const holder = (g) => g.players.find((p) => p.id === g.state.summit.carrier && p.ready && !p.down && !p.out)
export function useSummit(g, p, o) {
  const s = g.state,
    q = s.summit
  if (o.n === 9) return g.evacuate(p)
  const tell = (t, sfx = 'page') => g.say(t, sfx, p.id)
  const h = holder(g)
  if (h && dist(p, h) > 18) return tell('接收机在' + h.name + '身上。等他靠近。')
  q.rev++
  switch (o.n) {
    case 1:
      return advance(g, p, '频段里有个短促的杂音。', 'wood')
    case 2:
      if (o.index !== pocket(s.nonce)) return tell('底下是冰。试试信号更强的地方。', 'grit')
      return advance(g, p, '挖到了桥头的绳扣。', 'clank')
    case 3:
      return advance(g, p, '扣好了。桥上别跑，队友可以蹲在桥头帮忙收绳。', 'clank')
    case 4:
      q.slide = 0
      return g.say('牵索断了！快躲到西边两块巨石后！', 'shock')
    case 5:
      return advance(g, p, '牌上写着 ' + channel(s.nonce) + '。', 'page')
    case 7:
      if (sight(p, peak) < 0.98) return tell('镜里没有峰顶。再往东北看。')
      return advance(g, p, '峰顶有人回了三下灯。', 'switch')
    case 8:
      if (o.index !== 1) {
        q.dial = 140 + ((q.dial - 140 + (o.index === 0 ? 8 : 1)) % 9)
        return g.say('电台调到 ' + q.dial + '。', 'switch')
      }
      if (q.dial !== channel(s.nonce)) return tell('只有杂音。按频率牌上的数字调。', 'hiss')
      return advance(g, p, '接通了。09 队让我们下山。', 'record')
  }
}
function avalanche(g, live, dt) {
  const q = g.state.summit
  if (q.slide < 0) return
  q.slide += dt
  for (const p of live) {
    if (inSlide(p, q.slide) && !protectedRock(p)) lose(g, p, '被雪浪卷走。', 'shock')
  }
  if (q.slide < 17) return
  q.slide = -1
  const survivor = live.find((p) => !p.out && !p.down && dist(p, stations[3]) < 85)
  if (survivor) advance(g, survivor, '雪停了，山口露出来了。', 'grit')
  else g.say('牵索又冻住了。回到雪崩槽。', 'grit')
}
// A tent can release a hound. Exposure freezes it even if it still has a target.
function tentWatch(g, live, dt) {
  const s = g.state,
    q = s.summit
  if (!q.disturbed && live.some((p) => !p.immune && !p.low && dist(p, tent) < 10)) {
    q.disturbed = true
    if ((s.nonce >>> 12) % 10 < 3) {
      q.dog = {
        x: 1157.6,
        z: 1708,
        baseY: footing(1157.6, 1708),
        mode: 'wait',
        yaw: Math.PI,
        age: 0,
        memory: 0,
      }
      g.say('帐篷里有爪子在刮。', 'dog')
    }
  }
  const a = q.dog
  if (!a || a.frozen) return
  a.age += dt
  if (a.age >= 15) {
    a.frozen = true
    a.mode = 'wait'
    g.say('它冻住了。', 'grit')
    return
  }
  let target,
    r = 44
  for (const p of live) {
    const d = dist(a, p)
    if (p.immune || d >= r || !g.map.line(a, p) || (sight(a, p) < 0.18 && !(p.gait === 3 && d < 12))) continue
    target = p
    r = d
  }
  if (target) {
    if (a.memory <= 0) g.say('它冲出来了！', 'dog', target.id)
    a.tx = target.x
    a.tz = target.z
    a.memory = 3.8
    target.chased = true
    if (r < 1.12) lose(g, target, '没能甩掉帐篷里的猎犬。', 'scare')
  } else a.memory = Math.max(0, a.memory - dt)
  a.mode = a.memory ? 'hunt' : 'wait'
  if (!a.memory) {
    a.yaw += dt * 0.74
    return
  }
  const dx = a.tx - a.x,
    dz = a.tz - a.z,
    l = Math.hypot(dx, dz)
  if (l < 0.1) return
  a.yaw = Math.atan2(-dx, -dz)
  const k = Math.min(1, (dt * Math.min(5.42, (15 - a.age) * 0.75)) / l)
  if (!g.map.collision(a.x + dx * k, a.z)) a.x += dx * k
  if (!g.map.collision(a.x, a.z + dz * k)) a.z += dz * k
  a.baseY = footing(a.x, a.z)
}
export function summitTick(g, dt) {
  const s = g.state,
    q = s.summit,
    live = g.players.filter((p) => p.ready && !p.down && !p.out)
  if (s.done.length && !holder(g)) q.carrier = live[0]?.id || 0
  q.time += dt
  g.map.summitTime = q.time
  const c = weatherAt(q.time)
  q.braced =
    s.done.length >= 3 &&
    live.some((p) => p.low && Math.abs(p.x - bridge.x) < 4 && Math.abs(Math.abs(p.z - bridge.z) - 11) < 3)
  for (const p of live) {
    p.chased = false
    const old = p.hypoxia || 0
    const exposed = p.z < 1580 && p.gait === 3
    p.hypoxia = Math.max(
      0,
      Math.min(1, old + dt * (exposed ? 0.052 + 0.003 * c.phase : p.gait === 2 ? -0.022 : -0.14)),
    )
    if (old < 0.7 && p.hypoxia >= 0.7) g.say('喘不上气了。慢走几步。', 'breath', p.id)
    if (p.hypoxia >= 0.96) {
      p.tired = true
      p.stamina = 0
    }
    if (Math.abs(p.z - bridge.z) < 9 && p.baseY + (p.lift || 0) < bridgeY - 9)
      lose(g, p, '落入冰缝。', 'shock')
    if (onBridge(p)) {
      if (s.done.length < 3) lose(g, p, '没挂保护绳。', 'clank')
      else if (!q.braced && (p.gait === 3 || p.lift > 0.22) && c.gust > 0.43) {
        if (!p.arrest) g.say('绳子绷紧了。放慢脚步，或请队友在桥头蹲下收绳。', 'clank', p.id)
        p.arrest = 1.45
      }
    }
    if (p.arrest > 0) p.arrest = Math.max(0, p.arrest - dt)
    for (const i of [0, 1]) {
      const gate = iceGate(i)
      if (Math.abs(p.x - gate.x) < 2 && Math.abs(p.z - gate.z) < 2) {
        if (openLane(q.time) !== i) lose(g, p, '冰川合拢了。', 'shock')
        else if (s.done.length === 5 && p.z < gate.z && (!holder(g) || dist(p, holder(g)) < 18))
          advance(g, p, '穿过冰缝了。', 'grit')
      }
    }
  }
  avalanche(g, live, dt)
  tentWatch(
    g,
    live.filter((p) => !p.down && !p.out),
    dt,
  )
}
