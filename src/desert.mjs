import {
  beacon,
  climate,
  desertHint,
  ground,
  range,
  refuge,
  shadowIndex,
  shelters,
  signs,
  sites,
  symbols,
} from '../public/desert.js'
import { sight } from '../public/levels.js'
import { lose } from './phenomena.mjs'

export function initDesert(g) {
  g.map.desertOpen = false
  g.state.desert = {
    time: 0,
    water: 0,
    big: 0,
    small: 0,
    stamp: 0,
    stars: 0,
    revision: 0,
    storm: 0,
    spirits: [],
    carrier: 0,
  }
}
export function desertPoint(g) {
  const n = g.state.done.length,
    a = sites[Math.max(0, n - 1)]
  const z = a.z + (n ? 4 : 7)
  return { x: a.x, z, baseY: ground(a.x, z) }
}
export function restoreDesert(g, v) {
  if (
    !v?.continuous ||
    v.level !== 19 ||
    v.rev !== 4 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 8 ||
    v.done.some((x, i) => x !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    d = s.desert,
    n = v.done.length,
    q = v.desert || {}
  s.done = v.done.slice()
  s.anchor = n - 1
  g.map.desertOpen = s.open = n === 8
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isInteger(v.deaths) ? Math.max(0, v.deaths) : 0
  const read = (k, max, alt = 0) => (Number.isInteger(q[k]) && q[k] >= 0 && q[k] <= max ? q[k] : alt)
  d.time = read('time', 1e8)
  d.water = n ? read('water', 3, 3) : 0
  if (n === 2) {
    d.big = read('big', 5)
    d.small = read('small', 3)
  }
  if (n === 4) d.stamp = read('stamp', 2)
  if (n === 6) d.stars = read('stars', 2)
}
function advance(g, p, feedback, sound = 'page') {
  const s = g.state,
    d = s.desert
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  g.map.desertOpen = s.open = s.done.length === 8
  d.carrier = p.id
  for (const q of g.players) q.safe = desertPoint(g)
  g.say(feedback + ' ' + desertHint(s), sound)
}
export function useDesert(g, p, o) {
  const s = g.state,
    d = s.desert
  const tell = (t, sound = 'page') => g.say(t, sound, p.id)
  if (o.n === 11) {
    const a = d.spirits.find((a) => a.live && a.id === o.id)
    if (a && d.water > 0) {
      d.water--
      a.live = false
      p.chased = false
      g.say('水泼上去，沙子散开了。还剩 ' + d.water + ' 份水。', 'splash')
    }
    return
  }
  if (o.n === 10) {
    d.water = 3
    d.revision++
    return g.say('水壶灌满了。', 'water')
  }
  if (o.n === 9) return g.evacuate(p)
  const bearer = g.players.find((q) => q.id === d.carrier && !q.out && !q.down)
  if (bearer && range(bearer, p) > 15) return tell('测绘图在' + bearer.name + '手里。等他靠近再动手。')
  d.revision++
  const marks = signs(s.nonce)
  switch (o.n) {
    case 1:
      d.water = 3
      return advance(g, p, '找到了三份水。沙暴里用 F 朝沙灵泼水。', 'water')
    case 2:
      if (sight(p, beacon(sites[1], 1)) < 0.985) return tell('透过石拱能看见天。把罗盘对准它。')
      return advance(g, p, '磁针指向了水源。', 'switch')
    case 3: {
      if (o.index === 0) d.big = 5
      if (o.index === 1) {
        const pour = Math.min(d.big, 3 - d.small)
        d.big -= pour
        d.small += pour
      }
      if (o.index === 2) d.small = 0
      if (d.big !== 4) return g.say('大罐 ' + d.big + ' 升，小罐 ' + d.small + ' 升。', 'water')
      d.water = 3
      return advance(g, p, '四升刚好。水壶也装满了。', 'splash')
    }
    case 4:
      if (o.index !== shadowIndex(s.nonce)) return tell('水流了回来。再看看三根石柱的高度。', 'water')
      return advance(g, p, '石槽里浮出一张拓片。按住 Tab 看图样。', 'clank')
    case 5:
      if (o.index !== marks[d.stamp]) {
        d.stamp = 0
        return g.say('印模弹回去了。重新按左到右的顺序压。', 'clank')
      }
      if (++d.stamp < 3) return g.say(symbols[o.index] + '压好了。', 'clank')
      return advance(g, p, '取到了帆布和绳索。', 'wood')
    case 6:
      if (climate(d.time).gust < 0.78) return tell('风太小了。等绳子拉直。', 'swish')
      return advance(g, p, '帆布拉起了信标。观星台在西北边。', 'swish')
    case 7: {
      const i = marks[d.stars]
      if (sight(p, beacon(sites[6], i)) < 0.985) return tell('镜里还差「' + symbols[i] + '」。找塔顶的标记。')
      if (++d.stars < 3) return g.say('对准了。下一座找「' + symbols[marks[d.stars]] + '」。', 'switch')
      return advance(g, p, '镜中出现了北殿的轮廓。', 'tape')
    }
    case 8:
      return advance(g, p, '绳子下面连着门栓。石门开了。', 'mech')
  }
}
function weather(g, p, c, dt) {
  const safe = refuge(p)
  if (p.immune > 0 || !g.state.done.length) p.exposure = 0
  const old = p.exposure || 0
  p.exposure = Math.max(
    0,
    old + dt * (safe ? -0.37 : c.sun / 72 + c.moon / 82 + c.storm / 95 - (1 - c.sun - c.moon) * 0.027),
  )
  if (old < 0.57 && p.exposure >= 0.57)
    g.say(
      c.moon > 0.45 ? '手开始发僵了。去石柱旁避风。' : '水壶已经烫手了。去石柱下歇一会儿。',
      'breath',
      p.id,
    )
  if (p.exposure >= 1 && lose(g, p, c.moon > 0.45 ? '倒在寒夜里。' : '没能走出热浪。', 'breath'))
    p.exposure = 0
}
// A storm uncovers figures at fixed sites. They cannot see through a dune or
// pursue anyone into a protected ruin. A splash removes one for this storm.
function spirits(g, live, c, dt) {
  const d = g.state.desert
  if (c.storm < 0.12) {
    d.spirits = []
    return
  }
  const storm = 1 + Math.floor((d.time + 22) / 157)
  if (d.storm !== storm) {
    d.storm = storm
    d.spirits = shelters.map((a, i) => {
      const x = a.x + (i % 2 ? 31 : -31),
        z = a.z - 42
      return { id: i, x, z, baseY: ground(x, z), yaw: i * 1.311, live: true, mode: 'wait', memory: 0 }
    })
    if (live.length) g.say('起沙了。躲进石柱群，或等它靠近再泼水。', 'air')
  }
  for (const a of d.spirits) {
    if (!a.live) continue
    let target,
      dist = 49
    for (const p of live) {
      const r = range(a, p)
      if (r >= dist || p.immune || p.down || refuge(p) || (r > 4 && sight(a, p) < 0.24) || !g.map.line(a, p))
        continue
      target = p
      dist = r
    }
    if (target) {
      if (a.mode !== 'hunt') g.say('有东西从沙里站起来了。', 'ghost', target.id)
      a.mode = 'hunt'
      a.tx = target.x
      a.tz = target.z
      a.memory = 4
      target.chased = true
      if (dist < 1.14) {
        lose(g, target, '被沙灵拖进了沙里。', 'scare')
        a.memory = 0
      }
    } else a.memory = Math.max(0, a.memory - dt)
    if (a.memory <= 0) {
      a.mode = 'wait'
      a.yaw += dt * 0.74
      continue
    }
    const dx = a.tx - a.x,
      dz = a.tz - a.z,
      r = Math.hypot(dx, dz)
    if (r < 0.24) continue
    const speed = Math.min(r, dt * 5.3)
    a.yaw = Math.atan2(-dx, -dz)
    const x = a.x + (dx * speed) / r,
      z = a.z + (dz * speed) / r
    if (!refuge({ x, z }) && !g.map.collision(x, z)) {
      a.x = x
      a.z = z
      a.baseY = ground(x, z)
    }
  }
}
export function desertTick(g, dt) {
  const s = g.state,
    d = s.desert
  const live = g.players.filter((p) => p.ready && !p.out && !p.down)
  if (s.done.length && !live.some((q) => q.id === d.carrier)) d.carrier = live[0]?.id || 0
  d.time += dt
  const c = climate(d.time)
  for (const p of live) {
    p.chased = false
    weather(g, p, c, dt)
  }
  spirits(g, live, c, dt)
}
