import { aerieHint, forkSide, leaves, notes, landmarks, spans, closeTo, opening } from '../public/aerie.js'
import { sight } from '../public/levels.js'
import { elevation } from '../public/landing.js'

export function initAerie(g) {
  g.state.aerie = { time: 0, beats: 0, turn: -1 }
  g.map.joined = false
}
export function aeriePoint(g) {
  const s = g.state,
    n = s.done.length,
    a = landmarks(s.nonce)
  return [
    g.map.spawn,
    g.map.spawn,
    a[1],
    { x: 1080, z: 2373, baseY: 115 },
    a[3],
    a[4],
    a[5],
    { x: 940, z: 748, baseY: 133 },
    a[7],
  ][n]
}
export function restoreAerie(g, save) {
  if (
    !save?.continuous ||
    save.level !== 21 ||
    save.rev !== 4 ||
    !Array.isArray(save.done) ||
    save.done.length > 8 ||
    save.done.some((v, i) => v !== i + 1) ||
    !Number.isInteger(save.nonce) ||
    save.nonce < 0 ||
    save.nonce > 0xffffffff
  )
    return
  g.reseed(save.nonce)
  const s = g.state,
    q = s.aerie
  s.done = save.done.slice()
  s.anchor = s.done.length - 1
  s.open = s.done.length === 8
  g.elapsed = Number.isFinite(save.elapsed) ? Math.max(0, save.elapsed) : 0
  g.deaths = Number.isSafeInteger(save.deaths) ? Math.max(0, save.deaths) : 0
  q.time = Number.isFinite(save.aerie?.time) ? Math.min(1e8, Math.max(0, save.aerie.time)) : g.elapsed
  q.turn = s.done.length >= 6 ? 1 : -1
  g.map.joined = q.turn === 1
  if (s.done.length === 4 && [1, 2].includes(save.aerie?.beats)) q.beats = save.aerie.beats
}
function mark(g, n, text, sound = 'wood') {
  const s = g.state
  if (s.done.length !== n - 1) return
  s.done.push(n)
  s.anchor = n - 1
  s.open = n === 8
  for (const a of g.players) a.safe = aeriePoint(g)
  g.say(text + ' ' + aerieHint(s), sound)
}
function ride(p, o, seconds) {
  p.transit = true
  p.gait = p.lift = p.vy = 0
  p.airRide = { tx: o.x, tz: o.z, type: o.action, age: 0, seconds, side: o.side, x: p.x, z: p.z, y: p.baseY }
}
export function useAerie(g, p, o) {
  const s = g.state,
    q = s.aerie,
    n = s.done.length
  const tell = (msg, sound = 'wood') => g.say(msg, sound, p.id)
  switch (o.action) {
    case 'listen':
    case 'reed':
    case 'quiet':
      ride(p, o, 2.3)
      return
    case 'climb':
      return ride(p, o, 6.2)
    case 'traverse':
      return ride(p, o, 7.8)
    case 'look': {
      const v = opening(q.time)
      p.scopeUntil = q.time + 1.35
      if (n !== 3) return tell('能看见墙后的云。', 'air')
      const angle = Math.atan2(v.baseY - p.baseY - 1.6, Math.hypot(v.x - p.x, v.z - p.z))
      if (sight(p, v) < 0.994 || Math.abs(p.pitch - angle) > 0.115)
        return tell('镜片上全是叶子。对准能看到天光的圆孔。', 'swish')
      return mark(g, 4, '孔里露出三座短桥。', 'swish')
    }
    case 'trace':
      return tell('从左往右，刻着 ' + leaves(s.nonce).join('、') + ' 道印子。', 'page')
    case 'turn':
      if (n === 5 && q.turn === -1) {
        q.turn = 0
        g.say('绳子松了。旁边有人蹲下压着绳尾，桥会转得快些。', 'wood')
      }
  }
}
const ease = (t) => t * t * (3 - 2 * t)
function animate(g, p, dt) {
  const r = p.airRide
  r.age += dt
  const t = Math.min(1, r.age / r.seconds),
    pair = spans[r.type]
  if (pair) {
    const e = pair[1 - r.side]
    const u = ease(t)
    p.x = r.x + (e.x - r.x) * Math.min(1, t * 6)
    if (r.type === 'climb') {
      const approach = ease(Math.min(1, t * 6)),
        leave = ease(Math.max(0, (t - 0.83) / 0.17))
      p.z = r.z + (2376.46 - r.z) * approach + (e.z - 2376.46) * leave
    } else p.z = r.z + (e.z - r.z) * u
    p.baseY =
      r.y +
      (e.baseY - r.y) * u +
      Math.sin(Math.PI * t) * (r.type === 'climb' ? 0.052 * Math.sin(t * 74) : 0.24 + 0.09 * Math.cos(t * 52))
  } else {
    const sit = ease(Math.min(1, t * 3.6, (1 - t) * 3.6))
    p.low = sit > 0.25
    p.x = r.x + (r.tx - r.x) * sit
    p.z = r.z + (r.tz - r.z) * sit
  }
  if (t < 1) return
  p.transit = false
  p.low = false
  delete p.airRide
  const s = g.state,
    n = s.done.length
  if (pair) {
    p.lastDeck = { x: p.x, z: p.z, baseY: p.baseY }
    if (!r.side) r.type === 'climb' ? mark(g, 3, '上面还有一层桥。') : mark(g, 7, '听见水声了。', 'surf')
  } else if (r.type === 'listen' && !n) mark(g, 1, '风声停了，能听见远处的叶子。', 'air')
  else if (r.type === 'reed' && n === 1 && r.side === forkSide(s.nonce))
    mark(g, 2, '叶响从木梯那边传来。', 'swish')
  else if (r.type === 'quiet' && n === 7) mark(g, 8, '水就在下面。', 'surf')
  else if (r.type === 'reed' && n === 1) g.say('只有风。去对面那张长椅听听。', 'air', p.id)
  else g.say('这里静得能听见自己呼吸。', 'air', p.id)
}
export function aerieTick(g, dt) {
  const s = g.state,
    q = s.aerie
  q.time += dt
  const live = g.players.filter((p) => p.ready && !p.out && !p.down)
  if (q.turn >= 0 && q.turn < 1) {
    const help = live.some((p) => p.low && closeTo(p, { x: 323, z: 1230, baseY: 108 }, 1.6))
    q.turn = Math.min(1, q.turn + dt * (help ? 0.48 : 0.23))
    if (q.turn === 1) {
      g.map.joined = true
      mark(g, 6, '桥头卡进去了。')
    }
  }
  const occupied = live.reduce((mask, p) => {
    if (p.transit || p.lift || p.vy) return mask
    const k = notes.findIndex((a) => closeTo(p, a, 1.32))
    return k < 0 ? mask : mask | (1 << k)
  }, 0)
  let pressed = occupied & ~(q.occupied || 0)
  q.occupied = occupied
  for (const p of live) {
    p.splice = Math.max(0, (p.splice || 0) - dt)
    if (p.airRide) {
      animate(g, p, dt)
      continue
    }
    if (p.baseY < 0) {
      if (elevation(p) < 58) {
        if (s.open && Math.hypot(p.x - 1200, p.z - 180) < 26) {
          g.evacuate(p)
          if (g.state !== s) return
        } else {
          Object.assign(p, p.lastDeck || p.safe || g.map.spawn, {
            vy: 0,
            lift: 0,
            relocated: p.relocated + 1,
            splice: 0.5,
            gait: 0,
          })
          g.say('穿过云，又落回了桥上。', 'air', p.id)
        }
      }
      continue
    }
    if (p.lift || p.vy) continue
    // Remember the last centred stretch, never an edge or the underside of a crossing.
    if (!p.lastDeck || Math.hypot(p.x - p.lastDeck.x, p.z - p.lastDeck.z) > 5) {
      if (
        [
          [0.56, 0],
          [-0.56, 0],
          [0, 0.56],
          [0, -0.56],
        ].every(([dx, dz]) => Math.abs(g.map.space.floor(p.x + dx, p.z + dz, p.baseY + 0.2) - p.baseY) < 0.2)
      )
        p.lastDeck = { x: p.x, z: p.z, baseY: p.baseY }
    }
    if (s.done.length === 4) {
      const k = notes.findIndex((a) => closeTo(p, a, 1.32))
      if (k >= 0 && pressed & (1 << k)) {
        pressed &= ~(1 << k)
        if (leaves(s.nonce)[q.beats] === k + 1) {
          q.beats++
          if (q.beats === 3) mark(g, 5, '第三块板弹了起来。西桥的绳子松了。')
          else g.say('桥板响了 ' + q.beats + ' 次。', 'wood')
        } else {
          q.beats = 0
          g.say('木板没响。回头看看横杆的绳圈。', 'air')
        }
      }
    }
  }
}
