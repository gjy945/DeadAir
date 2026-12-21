import {
  bound,
  startRoad,
  part,
  nextBreak,
  nextExit,
  station,
  limit,
  tangent,
  tunnelLength,
  roadHint,
  fogBank,
} from '../public/highway.js'
import { lose } from './phenomena.mjs'

const live = (p) => p.ready && !p.out && !p.down
function checkpoint(s) {
  const r = s.road
  return Math.min(27000, Math.floor(r.distance / 1500) * 1500)
}
export function restoreRoad(g, v) {
  if (
    v?.rev !== 4 ||
    v.level !== g.map.episode ||
    !v.continuous ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 4294967295
  )
    return
  const d = v.road
  if (!Number.isInteger(d) || d < 0 || d > 27000 || d % 1500) return
  g.reseed(v.nonce)
  g.state.road = startRoad(d)
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
export function driveUse(g, p) {
  const s = g.state,
    r = s.road
  if (!live(p) || r.parked) return
  if (!r.started) {
    r.driver = p.id
    r.started = true
    g.say(p.name + ' 点火了。W 加速，S 刹车，A / D 转向。', 'ignition')
  } else if (r.driver === p.id) {
    r.high = !r.high
    g.say(r.high ? '远光' : '近光', 'switch')
  } else if (r.speed < 0.2) {
    r.driver = p.id
    g.say(p.name + ' 接过方向盘。', 'gear')
  } else demist(g, p)
}
export function demist(g, p) {
  const r = g.state.road
  if (r.parked || !r.started || r.dryUntil > g.time) return
  r.wet = 0
  r.dryUntil = g.time + 8
  g.say('', 'hiss', p.id)
}
function crash(g, source) {
  const s = g.state,
    r = s.road
  if (r.hitUntil > g.time) return
  r.speed *= 0.38
  r.sideSpeed = 0
  r.steer = 0
  r.damage++
  r.hitAt = r.distance
  r.hitUntil = g.time + 2.6
  g.say(source + '　车损 ' + r.damage + ' / 3', 'impact')
  if (r.damage < 3) return
  for (const p of g.players)
    if (live(p)) {
      p.immune = 0
      lose(g, p, '没能逃出车厢。', 'impact')
    }
  s.road = startRoad(checkpoint(s))
  g.enemy.active = false
}
function park(g) {
  const s = g.state,
    r = s.road
  r.parked = true
  r.speed = 0
  s.open = true
  g.enemy.active = false
  for (const [i, p] of g.players.entries()) {
    p.seated = false
    p.x = g.map.spawn.x + (i % 2 ? 1 : -1) * 1.43
    p.z = g.map.spawn.z - 3.8 - 1.33 * Math.floor(i / 2)
    p.relocated++
    p.keys.fwd = p.keys.side = 0
  }
  g.say('发动机熄了。前面有一排路灯，走过去。', 'slam')
}
export function roadTick(g, dt) {
  const s = g.state,
    r = s.road
  if (r.parked) return
  const crew = g.players.filter(live)
  if (!crew.length || !r.started) return
  const p = crew.find((a) => a.id === r.driver) || crew[0]
  if (r.driver !== p.id) {
    r.driver = p.id
    g.say(p.name + ' 接过方向盘。', 'gear')
  }
  const k = g.time - p.last < 0.45 ? p.keys : { fwd: 0, side: 0 }
  if (r.turn) {
    r.speed = bound(r.speed + k.fwd * dt * (k.fwd < 0 ? 10 : 4), 0, limit)
    r.sideSpeed = 0
    r.tunnel = Math.min(tunnelLength, r.tunnel + r.speed * dt)
    r.x *= Math.exp(-dt * 2)
    r.steer *= Math.exp(-dt * 2)
    if (r.tunnel === tunnelLength) park(g)
    return
  }
  const prev = r.distance,
    barrier = nextBreak(s),
    exit = nextExit(s)
  r.speed = bound(r.speed + dt * k.fwd * (k.fwd < 0 ? 11 : 4.35), 0, limit)
  r.distance += dt * r.speed
  const turn = tangent(r.distance) - tangent(prev)
  r.steer += (k.side - r.steer) * (1 - Math.exp(-dt * 9))
  r.sideSpeed += (r.steer * 6.6 - r.sideSpeed) * (1 - Math.exp(-dt * 6)) - turn * r.speed
  r.x += r.sideSpeed * dt * Math.min(1, r.speed / 5)
  if (Math.abs(r.x) > 7.65) {
    r.x = Math.sign(r.x) * 7.36
    crash(g, '撞上了护墙。')
  }
  if (s.road !== r) return
  if (barrier.at < 27700 && prev < barrier.at && r.distance >= barrier.at) {
    const shadow = barrier.kind === 'shadow'
    if (barrier.kind === 'wash') {
      if (Math.abs(r.x - barrier.lane) < 2.8 && r.speed > 50 / 3.6) {
        r.wet = 1
        r.speed *= 0.6
        r.sideSpeed = (barrier.lane > 0 ? -1 : 1) * 5
        g.say('打滑了，稳住方向！', 'water')
      }
    } else if (shadow && (Math.abs(r.x - barrier.lane) < 2.2 || r.high))
      crash(g, r.high ? '那张脸跟着远光过来了。' : '它撞上了挡风玻璃。')
    else if (!shadow && Math.abs(r.x - barrier.lane) > barrier.gap - 1.02) crash(g, '没避开断墙。')
    else if (r.damage && r.distance - (r.hitAt || 0) > 3200) {
      r.damage--
      r.hitAt = r.distance
    }
  }
  if (s.road !== r) return
  if (prev < exit.at - 4 && r.distance >= exit.at - 4) {
    if (exit.sign * r.x > 3.35 && exit.correct) {
      r.turn = exit.sign
      r.entry = r.x
      r.distance = exit.at - 4
      r.speed = Math.min(10, r.speed)
      r.sideSpeed = 0
      r.pressure = 0
      r.wet = 0
      g.enemy.active = false
      g.say('进隧道了。表怎么走得这么快？', 'gear')
      return
    }
    if (exit.sign * r.x > 3.35) crash(g, '路牌和收音机的数字对不上。')
    else if (exit.correct) g.say('开过了。留意下一处 ' + station(s) + '。', 'hiss')
  }
  if (s.road !== r) return
  if (part(prev) !== part(r.distance) || (prev < 27400 && r.distance >= 27400)) g.say(roadHint(s), 'voice')
  if (prev < 14500 && r.distance >= 14500) g.say('', 'ghost')
  r.wet = bound(r.wet + dt * (fogBank(r.distance) > 0.35 && !(r.dryUntil > g.time) ? 0.028 : -0.09), 0, 1)
  if (barrier.kind === 'shadow' && prev < barrier.at - 129 && r.distance >= barrier.at - 129)
    g.say(r.high ? '快关远光！' : '', 'ghost')
  const stalk = part(r.distance) === 2 && r.distance % 1040 < 310
  const before = r.pressure
  r.pressure = bound(r.pressure + dt * (r.speed < 2 ? 0.073 : stalk && r.speed < 21 ? 0.048 : -0.091), 0, 1)
  if (before < 0.38 && r.pressure >= 0.38) g.say('有人在敲后窗。快开！', 'wood')
  if (r.pressure >= 1) {
    r.pressure = 0.15
    crash(g, '后窗裂了。')
  }
}
