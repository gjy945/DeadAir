import {
  stations,
  goals,
  at,
  dist,
  surveyAt,
  strain,
  aimed,
  current,
  streamSide,
  swingTime,
  gardenHint,
  abyss,
  dock,
} from '../public/garden.js'
import { clear } from '../public/levels.js'
import { lose } from './phenomena.mjs'
const alive = (p) => p.ready && !p.down && !p.out && !p.basket
const home = goals[5].m + 242
const howl = (m) => ({ ...at(m), m, mode: 'patrol', target: 0, last: m, until: 0, hits: 0, yaw: 0 })
export function initGarden(g) {
  g.state.garden = { time: 0, scream: 0, dew: 0, water: 0, hound: howl(home), trail: null }
}
export function gardenPoint(g) {
  const n = g.state.done.length
  return n === 0 ? stations[0] : n === 9 ? stations[dock] : goals[n - 1]
}
export function restoreGarden(g, v) {
  if (
    !v?.continuous ||
    v.rev !== 4 ||
    v.level !== 27 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 14 ||
    v.done.some((x, i) => x !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    q = s.garden
  s.done = v.done.slice()
  s.anchor = s.done.length - 1
  s.open = s.done.length === 14
  const valid = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(n, 1e8)) : 0)
  q.time = valid(v.garden?.time)
  q.dew = s.done.length > 5 ? 100 : Math.min(100, valid(v.garden?.dew))
  q.water = s.done.length > 9 ? 100 : Math.min(100, valid(v.garden?.water))
  g.elapsed = valid(v.elapsed)
  g.deaths = Number.isSafeInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
function mark(g, text, fx) {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 14
  for (const p of g.players) p.safe = gardenPoint(g)
  g.say(text + ' ' + gardenHint(s), fx)
}
function scream(g, o) {
  const q = g.state.garden
  if (q.scream > q.time) return
  q.voice = { x: o.x, z: o.z, baseY: o.baseY }
  q.scream = q.time + 6
  g.say('树里有东西在叫，蹲下护住耳朵！', 'mech')
}
export function guide(g, p) {
  if (!alive(p) || p.capacitor > 0) return
  const s = g.state,
    q = s.garden,
    n = s.done.length,
    a = goals[n],
    loc = surveyAt(p)
  if (!loc || !a) return
  const m = loc.m
  p.capacitor = 9
  q.trail = { m, dir: m > a.m + 2 ? -1 : 1, until: q.time + 8, who: p.id }
  if (Math.abs(m - home) < 180) {
    const dog = q.hound
    dog.mode = 'lure'
    dog.until = q.time + 12
    dog.last = Math.max(home - 138, m - 24)
    dog.target = 0
    dog.hits = 0
    g.say('猎犬跟着虫群跑了。', 'wing')
  }
  if (n === 1 && dist(a, p) < 12) return mark(g, '亮粉粘在了壶口。', 'wing')
  if (n === 10 && dist(a, p) < 12) return mark(g, '虫群正在往树根下面钻。', 'wing')
}
export function useGarden(g, p, o) {
  if (!alive(p)) return
  const s = g.state,
    q = s.garden,
    n = s.done.length
  if (o.n === 8 && n >= 8) {
    Object.assign(p, {
      basket: swingTime,
      sway: 0,
      water: 0,
      takeX: p.x,
      takeZ: p.z,
      gait: 0,
      lift: 0,
      vy: 0,
    })
    if (n === 8) mark(g, '篮子动了。用 A、D 摆到水帘下面。', 'creak')
    return
  }
  if (o.n !== n) return
  const say = (text, fx = 'gear') => g.say(text, fx, p.id)
  switch (n) {
    case 0:
      return mark(g, '壶底裂了，得用菌丝补上。', 'gear')
    case 1:
    case 10:
      return guide(g, p)
    case 2:
      if (o.k !== strain(s.nonce)) return say('颜色对不上，菌丝没粘住。', 'hiss')
      return mark(g, '壶底的缝合上了。', 'water')
    case 3:
      if (!p.low) {
        scream(g, o)
        return
      }
      q.scream = 0
      return mark(g, '声音断了。磁头下面压着半块有裂纹的石片。', 'switch')
    case 4:
      if (o.k !== 2) return say('断口合不上。', 'grit')
      return mark(g, '石片嵌进去了。头顶开始滴水。', 'clank')
    case 5:
      if (q.dew < 100) return say('壶还没满。站进飘起来的水珠里。', 'water')
      return mark(g, '壶满了。猎犬能听见跑步声，按 G 可以引开它。', 'splash')
    case 6:
      return mark(g, '拉绳松了，树冠上的日晷露了出来。', 'creak')
    case 7:
      if (!aimed(p)) return say('日晷的影子还没落进凹槽。', 'metal')
      return mark(g, '日晷卡住了，采水篮正在往回滑。', 'mech')
    case 9:
      if (q.water < 54) {
        if (q.hose == null) {
          q.hose = q.time
          return g.say('水不够。把壶放在漏水管下，听到水声变小再取。', 'water')
        }
        q.water = Math.min(100, q.water + Math.max(0, q.time - q.hose) * 7)
        q.hose = q.time
        if (q.water < 54) return say('水还没接够。', 'water')
      }
      return mark(g, '管子里有水了。', 'water')
    case 11:
      return mark(g, '管线接好了。到下游看压力表。', 'metal')
    case 12:
      if (Math.abs(current(q) - 0.5) > 0.135) return say('闸板弹回去了。指针到中线再拉。', 'clank')
      return mark(g, '水流进了树心。', 'splash')
    case 13:
      return mark(g, '水面冒出了热气。', 'water')
    case 14:
      if (s.open) g.evacuate(p)
  }
}
// The hound follows the curved root. Only a light in its forward field or
// a nearby running footfall refreshes the four-second search memory.
function hunt(g, crew, dt) {
  const q = g.state.garden,
    d = q.hound,
    t = q.time
  let nearest,
    range = Infinity
  for (const [p, loc] of crew) {
    if (Math.abs(loc.m - home) > 155) {
      p.wasLit = p.light
      continue
    }
    const r = dist(p, d),
      angle = Math.atan2(p.x - d.x, p.z - d.z)
    const lamp = p.light && r < 38 && Math.cos(d.yaw - angle) > 0.22 && clear(g.map, p, d)
    if (lamp && r < 22 && Math.cos(Math.atan2(p.x - d.x, p.z - d.z) - p.yaw) > 0.91 && !p.wasLit) {
      d.hits++
      if (d.hits === 3) {
        d.mode = 'flee'
        d.target = 0
        d.hits = 0
        d.until = t + 17
        d.last = home + 145
        g.say('猎犬缩回林子里了。', 'cry1')
      }
    }
    p.wasLit = p.light
    if (r < range && (lamp || r < 2.5 || (p.gait === 3 && r < 32)) && Math.abs(d.m - loc.m) < 48) {
      nearest = [p, loc]
      range = r
    }
  }
  if (!['lure', 'flee'].includes(d.mode) && nearest) {
    const [p, loc] = nearest
    if (d.mode !== 'hunt') g.say('前面有犬吠声。', 'cry1', p.id)
    d.mode = 'hunt'
    d.target = p.id
    d.last = loc.m
    d.until = t + 4
  }
  if (d.mode !== 'patrol' && t > d.until) {
    d.mode = 'patrol'
    d.target = 0
    d.hits = 0
  }
  if (d.mode === 'patrol') d.last = home + 45 * Math.sin(t * 0.057)
  const speed = d.mode === 'hunt' ? 5.14 : d.mode === 'patrol' ? 2.45 : 5.9
  const m = d.m + Math.sign(d.last - d.m) * Math.min(Math.abs(d.last - d.m), dt * speed)
  const a = at(m)
  if (Math.abs(d.m - m) > 0.002) d.yaw = Math.atan2(a.x - d.x, a.z - d.z)
  Object.assign(d, { m, x: a.x, z: a.z, baseY: a.baseY })
  if (d.mode !== 'hunt') return
  for (const [p] of crew) {
    if (p.id === d.target) p.chased = true
    if (dist(p, d) < 1.27) lose(g, p, '没能躲过树冠上的猎犬。', 'fall')
  }
}
export function gardenTick(g, dt) {
  const s = g.state,
    q = s.garden,
    crew = []
  q.time += dt
  for (const p of g.players) {
    p.chased = false
    if (p.down || p.out || !p.ready) continue
    if (p.basket) {
      const f = 1 - p.basket / swingTime
      if (((f > 0.24 && f < 0.44) || (f > 0.63 && f < 0.82)) && p.sway * streamSide(f) > 1.9) {
        p.water = Math.min(100, p.water + dt * 5)
        q.water = Math.max(p.water, q.water)
      }
      continue
    }
    const y = p.baseY + p.lift
    if (p.vy < -16 || y < abyss + 0.1) {
      lose(g, p, '从树根上坠落。', 'fall')
      continue
    }
    const loc = surveyAt(p)
    if (!loc || p.lift > 1.15) continue
    crew.push([p, loc])
    if (q.scream > q.time && dist(q.voice, p) < 27 && !p.low) {
      p.ringing = (p.ringing || 0) + dt
      if (p.ringing > 4.5) lose(g, p, '没能躲开掩没哨兵的尖叫。', 'fall')
    } else p.ringing = 0
    if (s.done.length === 5 && dist(p, goals[5]) < 3.6 && !p.gait) q.dew = Math.min(100, q.dew + dt * 19)
  }
  hunt(g, crew, dt)
}
