import {
  coldValve,
  raftX,
  at,
  dist,
  blocked,
  wallAt,
  tile,
  stations,
  location,
  sewerHint,
  pattern,
  pocket,
  crest,
  hot,
  isWet,
  surge,
  steamAt,
  watches,
  nests,
} from '../public/sewer.js'
import { lose } from './phenomena.mjs'
const alive = (p) => p.ready && !p.down && !p.out
const near = (p, o, r) => dist(p, o) < r && !blocked(p, o)
export function initSewer(g) {
  g.sewerTravel = new Map()
  g.drainLamps = new Map()
  g.map.sewerState = g.state.sewer = {
    unlocked: false,
    hound: { ...at(100, 78), yaw: 0, mode: 'patrol', hits: 0, until: 0, goal: 327 },
    time: 0,
    tool: 0,
    dry: 0,
    beat: 0,
    echoUntil: 0,
    floatUntil: 0,
    launch: null,
    tap: null,
    bite: {},
    wash: {},
    heat: {},
    eyes: watches.map((a) => ({ ...a, target: null, hush: 0, forget: 0, quiet: 0 })),
    rats: nests.map((a) => ({ ...a, yaw: 0 })),
  }
}
export function sewerPoint(g) {
  const s = g.state,
    n = s.done.length
  if (!n) return at(20, 104)
  if (n === 7) return at(78, 66)
  if (n === 9) return { x: raftX(s.sewer), z: 384, baseY: 0 }
  return location(s, n - 1)
}
export function restoreSewer(g, v) {
  if (
    !v?.continuous ||
    v.level !== 29 ||
    v.rev !== 4 ||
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
    q = s.sewer,
    n = v.done.length,
    a = v.sewer || {}
  const finite = (t) => (Number.isFinite(t) ? Math.max(0, Math.min(1e8, t)) : 0)
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = n === 14
  q.unlocked = n >= 3
  q.tool = n < 2 ? 0 : a.tool === 14 ? 14 : 1
  q.time = finite(a.time)
  q.dry = n >= 4 ? 36 : n === 3 ? Math.min(36, finite(a.dry)) : 0
  q.beat = n === 7 ? Math.min(2, Math.floor(finite(a.beat))) : 0
  if (n >= 9) q.launch = n === 9 ? q.time - Math.min(46, finite(a.ride)) : q.time - 46
  g.elapsed = finite(v.elapsed)
  g.deaths = Number.isSafeInteger(v.deaths) && v.deaths > 0 ? v.deaths : 0
}
function advance(g, line, fx) {
  const s = g.state
  s.done.push(s.done.length + 1)
  s.anchor = s.done.length - 1
  s.open = s.done.length === 14
  s.sewer.unlocked = s.done.length >= 3
  for (const p of g.players) p.safe = sewerPoint(g)
  g.say(line + ' ' + sewerHint(s), fx)
}
export function tapPipe(g, p) {
  const s = g.state,
    q = s.sewer
  if (p.capacitor > 0 || !alive(p)) return
  p.capacitor = 1.6
  if (s.done.length === 13 && near(p, stations[13], 4)) {
    q.testUntil = q.time + 10
    g.say(coldValve(s) < 0 ? '北管摸着凉。南管烫手。' : '南管摸着凉。北管烫手。', 'hiss')
    return
  }
  if (s.done.length === 7 && near(p, stations[7], 6)) {
    q.echoUntil = q.time + 8
    g.say('听，两边的管子在响。', 'clank')
    return
  }
  const a = { x: p.x, z: p.z }
  for (let i = 0; i < 20; i++) {
    const x = a.x - 0.45 * Math.sin(p.yaw),
      z = a.z - 0.45 * Math.cos(p.yaw)
    if (wallAt(x, z)) break
    a.x = x
    a.z = z
  }
  q.tap = { ...a, until: q.time + 8, name: p.name }
  g.say('管子那头有回声。', 'clank', p.id)
}
export function useSewer(g, p, o) {
  const s = g.state,
    q = s.sewer,
    n = s.done.length
  if (!alive(p) || n !== o.n || !near(p, o, 2.36)) return
  const say = (t, fx = 'grit') => g.say(t, fx, p.id)
  switch (n) {
    case 0:
      return advance(g, '绳子上有一张排水图。按住 Tab 看。', 'gear')
    case 1:
      q.tool = o.id
      return advance(g, o.id === 14 ? '配重取下来了。' : '扳手还能用。', 'clank')
    case 2:
      if (q.tool === 14 && p.pitch > -0.22) return say('配重得挂在下面的链条上。')
      return advance(g, q.tool === 14 ? '配重把栅栏吊起来了。' : '螺帽松了。栅下的水退了。', 'mech')
    case 3:
      if (q.dry < 36) return say('绳子还湿着。沿石台走一段，别踩中间的水。')
      return advance(g, '绳子固定好了。', 'creak')
    case 4:
      q.floatUntil = q.time + (pocket(s) === 70 ? 24 : 15)
      return advance(g, '浮筒顺着水漂走了。', 'splash')
    case 5:
      if (o.x !== pocket(s) * 4 || q.floatUntil > q.time) return say('浮筒还没漂到。', 'water')
      return advance(g, '浮筒下挂着半截布条。', 'water')
    case 6:
      if (near(q.rats[3], o, 3.5)) return say('先把泵边的尸鼠引开。')
      return advance(g, '叶轮转了。回压管在响。', 'motor')
    case 7:
      if (q.echoUntil <= q.time) return say('贴近管子，按 G 听。')
      if (pattern(s)[q.beat] !== o.side) {
        q.beat = 0
        return say('顺序错了，水又顶回来了。', 'hiss')
      }
      if (++q.beat < 3) return g.say('管夹扣住了。', 'clank')
      return advance(g, '落差井开始泄水了。', 'splash')
    case 8:
      q.launch = q.time
      return advance(g, '木排顺水漂走了。', 'creak')
    case 9:
      if (q.time - q.launch < 44) return say('牵引链还在动。')
      return advance(g, '木排靠岸了。', 'clank')
    case 10:
      if (!crest(q.time)) return say('水位太低，冲不到滤网。', 'water')
      return advance(g, '黑泥冲下去了。', 'splash')
    case 11:
      if (steamAt(q.time)) return say('太烫，等它停一下。', 'hiss')
      return advance(g, '排气嘴松了。北边管道开始放汽。', 'hiss')
    case 12:
      if (p.pitch < 0.48) return say('抬头，钩子在梯子上边。')
      return advance(g, '上面吹来一股热风。', 'mech')
    case 13:
      if (!q.testUntil || q.testUntil <= q.time) return say('先按 G 试试管温。')
      if (o.side !== coldValve(s)) return say('烫！换另一边。', 'hiss')
      return advance(g, '回水通了。梯子旁的铁栅升起来了。', 'mech')
    case 14:
      if (s.open) g.evacuate(p)
  }
}
// In a bend, first retrace the last visible opening. No entity can jump a
// corner, including when following a remembered position or returning home.
function approach(a, b, step) {
  const d = dist(a, b)
  a.moving = false
  if (d < 0.04) return
  const f = Math.min(step / d, 1),
    x = a.x + (b.x - a.x) * f,
    z = a.z + (b.z - a.z) * f
  if (wallAt(x, z)) return
  a.yaw = Math.atan2(x - a.x, z - a.z)
  a.x = x
  a.z = z
  a.moving = true
}
// Build a reverse route once per nest. Only the map data is cached, never
// a player or a live actor. Try the next visible junction before centering.
const returns = new WeakMap()
function returnTo(a, home, step) {
  if (near(a, home, 42)) return approach(a, home, step)
  const cell = tile(a.x, a.z)
  if (!cell) return
  let next = returns.get(home)
  if (!next) {
    const start = tile(home.x, home.z),
      queue = [start]
    next = new Map([[start, start]])
    for (const c of queue) {
      for (const [mask, x, z] of [
        [1, 0, -4],
        [2, 4, 0],
        [4, 0, 4],
        [8, -4, 0],
      ]) {
        if (!(c.arms & mask)) continue
        const b = tile(c.x + x, c.z + z)
        if (b && !next.has(b)) {
          next.set(b, c)
          queue.push(b)
        }
      }
    }
    returns.set(home, next)
  }
  const dest = next.get(cell)
  approach(a, dest && !blocked(a, dest) ? dest : cell, step)
}
function pursuit(g, e, home, crew, dt) {
  const s = g.state,
    q = s.sewer,
    t = q.time
  e.moving = false
  if (t < e.quiet) return
  const beacon = s.beacon
  if (beacon && beacon.end > g.time && near(e, beacon, 17)) {
    e.target = null
    e.hush = e.forget = 0
    return approach(e, beacon, dt * 1.35)
  }
  const visible = crew
    .filter((p) => near(e, p, 19) && !p.immune && (p.light || (p.pitch > -0.52 && dist(e, p) < 10)))
    .sort((a, b) => dist(e, a) - dist(e, b))
  const player = visible.find((p) => p.id === e.target) || visible[0]
  if (player) {
    if (e.target !== player.id) g.say('关掉手电，低头。', 'scare', player.id)
    e.target = player.id
    e.last = { x: player.x, z: player.z }
    e.hush = 0
    e.forget = t + 4
    player.chased = true
    approach(e, e.last, dt * (player.light ? 1.83 : 1.44))
    if (dist(e, player) < 0.81 && lose(g, player, '被笑魇拖进了暗沟。', 'scare')) {
      e.target = null
      e.quiet = t + 9
    }
  } else if (e.target != null) {
    const hidden = crew.find((p) => p.id === e.target)
    if (hidden && !hidden.light && hidden.pitch <= -0.52) e.hush += dt
    else e.hush = 0
    if (e.hush >= 2.15 || t > e.forget || !hidden) {
      e.target = null
      e.quiet = t + 31
      e.hush = 0
    } else approach(e, e.last, dt * 0.67)
  } else returnTo(e, home, dt * 0.52)
}
// One hound holds the eastern dry bypass. A lit player must be in its
// forward cone. Rattling pipes can draw it from either direction.
function hunt(g, crew, dt) {
  const q = g.state.sewer,
    d = q.hound,
    t = q.time
  if (t > d.until && d.mode !== 'patrol') {
    d.mode = 'patrol'
    d.target = null
    d.hits = 0
  }
  let nearest,
    range = Infinity
  for (const p of crew) {
    const edge = p.light && !g.drainLamps.get(p.id)
    g.drainLamps.set(p.id, p.light)
    if (p.immune || d.mode === 'flee' || dist(p, d) > 21 || blocked(p, d)) continue
    const yaw = Math.atan2(p.x - d.x, p.z - d.z)
    if (Math.cos(yaw - d.yaw) < 0.24) continue
    if (edge && Math.cos(yaw - p.yaw) > 0.9 && Math.abs(p.pitch) < 0.47) {
      if (++d.hits >= 3) {
        d.mode = 'flee'
        d.until = t + 18
        d.goal = p.z > d.z ? 273 : 351
        d.target = null
        g.say('猎犬退到了弯道。', 'cry1')
        return
      }
    }
    if ((p.light || dist(p, d) < 7) && dist(p, d) < range) {
      nearest = p
      range = dist(p, d)
    }
  }
  const lure = g.state.rattle?.end > g.time ? g.state.rattle : q.tap?.until > t ? q.tap : null
  if (d.mode !== 'flee' && lure && near(lure, d, 25)) {
    d.mode = 'lure'
    d.goal = lure.z
    d.until = t + 3
    d.target = null
  } else if (nearest && d.mode !== 'lure') {
    if (d.mode !== 'hunt') g.say('前面有狗。用手电晃它的眼睛。', 'cry1', nearest.id)
    d.mode = 'hunt'
    d.target = nearest.id
    d.goal = nearest.z
    d.until = t + 4
    nearest.chased = true
  }
  if (d.mode === 'patrol') d.goal = 312 + 26 * Math.sin(0.06 * t)
  const z = Math.min(351.6, Math.max(272.4, d.goal))
  approach(d, { x: 400, z }, dt * (d.mode === 'patrol' ? 1.23 : d.mode === 'flee' ? 4.8 : 2.47))
  if (d.mode === 'hunt' && nearest && dist(d, nearest) < 1.06) lose(g, nearest, '被猎犬堵在旁通沟。', 'fall')
}
export function sewerTick(g, dt) {
  const s = g.state,
    q = s.sewer,
    t = (q.time += dt),
    crew = g.players.filter(alive)
  for (const p of crew) p.chased = false
  hunt(g, crew, dt)
  q.eyes.forEach((e, i) => pursuit(g, e, watches[i], crew, dt))
  q.rats.forEach((r, i) => {
    const home = nests[i],
      toy = s.rattle?.end > g.time ? s.rattle : q.tap?.until > t ? q.tap : null
    const food = toy && near(r, toy, 18) ? toy : null
    const p = crew.find((p) => near(r, p, 4.1) && dist(p, home) < 6)
    const a = tile(home.x, home.z)
    const jitter = 1.55 * Math.sin(t * 0.78 + i * 9.7)
    const roam = { x: home.x + (a.ns ? 0.86 : jitter), z: home.z + (a.ns ? jitter : -0.86) }
    if (!food && !p && !near(r, roam, 12)) returnTo(r, home, dt * 0.92)
    else approach(r, food || p || roam, dt * (food ? 2.55 : p ? 1.37 : 0.64))
  })
  let dry = 0
  for (const p of crew) {
    const prev = g.sewerTravel.get(p.id)
    g.sewerTravel.set(p.id, { x: p.x, z: p.z })
    if (s.done.length === 3 && prev && !isWet(p) && p.z <= 249 && p.x < 172)
      dry = Math.max(dry, Math.min(dt * 1.21, dist(p, prev)))
    const id = p.id
    const update = (list, active, limit, reason, fx) => {
      if (p.immune > 0 || !alive(p)) {
        list[id] = 0
        return
      }
      const old = list[id] || 0
      list[id] = Math.max(0, old + (active ? dt : -dt * 2.6))
      if (list[id] >= limit && lose(g, p, reason, fx)) list[id] = 0
    }
    const raft = q.launch != null && Math.abs(p.x - raftX(q)) < 2.2 && Math.abs(p.z - 384) < 1.1
    update(q.wash, !raft && surge(p) && crest(t) && isWet(p), 3.65, '被暗流卷进了竖井。', 'splash')
    update(
      q.bite,
      q.rats.some((r) => Math.abs(p.x - r.x) < 0.86 && Math.abs(p.z - r.z) < 0.86 && near(p, r, 0.89)),
      2.4,
      '没能甩开尸鼠。',
      'fall',
    )
    update(q.heat, hot(p) && steamAt(t) && p.x > 375.56, 2.18, '没躲开热汽。', 'hiss')
  }
  q.dry = Math.min(36, q.dry + dry)
}
