import { way, cityHint, stops, lines, traffic, beacon, busX, terminus } from '../public/city.js'
import { len, sight } from '../public/levels.js'
import { lose } from './phenomena.mjs'
export function initCity(g) {
  const seed = g.state.nonce
  g.map.cityState = g.state.city = {
    paper: seed % 3,
    ssid: 'MZ-' + (110 + (seed % 877)),
    line: 1 + ((seed >>> 4) % 2),
    drain: (seed >>> 6) % 3,
    dog: { x: way[0][0], z: way[0][1], yaw: Math.PI, next: 1 },
    z: terminus,
    trip: 0,
    clock: 0,
    brake: 0,
  }
}
export function restoreCity(g, v) {
  if (
    !v?.continuous ||
    v.level !== 17 ||
    v.rev !== 4 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 4294967295 ||
    !Array.isArray(v.done) ||
    v.done.length > 8 ||
    v.done.some((x, i) => x !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    f = s.city,
    n = v.done.length
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = n === 8
  if (n >= 4) Object.assign(f.dog, { x: 823, z: 844, next: way.length })
  if (n >= 5) f.brake = 1
  if (n >= 7) f.z = stops[f.line]
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
export function cityPoint(g) {
  const s = g.state,
    f = s.city
  const [x, z, baseY = 0] = [
    [150, 1556],
    [150, 1551],
    [g.map.items[1 + f.paper].x, 1551],
    [130, 1088],
    [824, 846],
    [825, 848],
    [1220, 840, 9],
    [1549, stops[f.line] - 4],
    [360, stops[f.line] + 9],
  ][s.done.length]
  return { x, z, baseY }
}
function done(g, text, sfx = 'switch') {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 8
  for (const p of g.players) p.safe = cityPoint(g)
  g.say(text + ' ' + cityHint(s), sfx)
}
function alight(g, p) {
  const f = g.state.city
  Object.assign(p, {
    transit: false,
    x: 1550,
    z: f.z - 4.74 + g.players.indexOf(p) * 0.8,
    baseY: 0,
    relocated: p.relocated + 1,
  })
}
export function useCity(g, p, o) {
  const f = g.state.city
  switch (o.n) {
    case 1:
      return done(g, '售票处搬了。', 'page')
    case 2:
      return o.id === f.paper + 1
        ? done(g, '报纸里夹着半张换乘票。', 'page')
        : g.say('这家的无线网名对不上。', 'page', p.id)
    case 3:
      return done(g, '它认得这个味道。', 'dog')
    case 5:
      f.coast = (Math.ceil((f.clock * 11 + 12) / 64) * 64 - f.clock * 11) / 11
      f.brake = 0.001
      return g.say('过街灯在闪，车还没停。', 'switch')
    case 6:
      if (sight(p, { x: beacon(g.state), z: 650 }) < 0.973)
        return g.say('北边有两座塔，找亮灯的那座。', 'switch', p.id)
      return done(g, (f.line === 1 ? '蓝' : '橙') + '灯亮了。')
    case 7:
      if (p.transit) {
        if (!f.moving) return alight(g, p)
        f.bell = true
        return g.say('停车铃响了。', 'switch')
      }
      Object.assign(p, { transit: true, lift: 0, vy: 0, baseY: 0.35, gait: 0, relocated: p.relocated + 1 })
      seat(g, p)
      return g.say('已上车。等同伴到齐就发车。', 'mech')
    case 8:
      if (o.id !== 8 + f.drain) return g.say('下面全是干泥。', 'clank')
      return done(g, '堵在下面的布团冲走了。', 'water')
    case 9:
      return g.evacuate(p)
  }
}
function seat(g, p) {
  const i = g.players.indexOf(p)
  p.x = busX + (i % 2 ? 0.39 : -0.39)
  p.z = g.state.city.z - 2.8 + Math.floor(i / 2) * 1.35
}
export function cityTick(g, dt) {
  const s = g.state,
    f = s.city,
    a = f.dog
  const team = g.players.filter((p) => !p.out && p.ready && !p.down)
  if (s.done.length === 3 && team.some((p) => len(p, a) < 19)) {
    const [x, z] = way[a.next],
      d = Math.hypot(x - a.x, z - a.z),
      k = Math.min(1, (dt * 4.65) / d)
    a.yaw = Math.atan2(x - a.x, z - a.z)
    a.x += (x - a.x) * k
    a.z += (z - a.z) * k
    if (k === 1 && ++a.next === way.length) done(g, '猎犬停在了路口。', 'dog')
  }
  if (f.brake > 0 && f.brake < 1) {
    f.brake = Math.min(1, f.brake + dt / (2 * f.coast))
    if (f.brake === 1) {
      // Leave both directions clear of the zebra crossing when traffic stops.
      f.clock = (Math.round((f.clock * 11) / 64) * 64) / 11
      done(g, '绿灯亮了。')
    }
  }
  f.clock += dt * (1 - f.brake)
  if (f.brake < 1)
    for (const vehicle of traffic(f.clock)) {
      for (const p of team)
        if (
          !p.immune &&
          Math.abs(p.x - vehicle.x) < (vehicle.van ? 1.36 : 1.02) &&
          Math.abs(p.z - vehicle.z) < (vehicle.van ? 3.1 : 2.52)
        ) {
          lose(g, p, '车没有声音。等绿灯再过街。', 'impact')
          if (g.state !== s || g.phase !== 'play') return
        }
    }
  if (s.done.length !== 6) return
  if (!f.moving && team.length && team.every((p) => p.transit) && g.players.every((p) => p.ready || p.out)) {
    f.moving = true
    f.trip++
    g.say(cityHint(s), 'mech')
  }
  if (!f.moving) return
  const next = stops.find((z) => z < f.z)
  const distance = f.z - next
  f.speed = Math.min(
    13,
    (f.speed || 0) + dt * 3,
    f.bell || next === stops.at(-1) ? Math.sqrt(6 * distance) : 13,
  )
  f.z = Math.max(next, f.z - dt * f.speed)
  for (const p of team) if (p.transit) seat(g, p)
  if (f.z !== next) return
  const i = stops.indexOf(next)
  if (i < stops.length - 1 && !f.bell) {
    g.say('经过' + lines[i] + '。下一站，' + lines[i + 1] + '。', 'switch')
    return
  }
  for (const p of team) if (p.transit) alight(g, p)
  f.moving = f.bell = false
  f.speed = 0
  if (i < f.line) g.say('这是' + lines[i] + '。回到前门可以继续坐。', 'mech')
  else done(g, i === f.line ? lines[i] + '到了。' : '坐过站了。沿大路往南走一个路口。', 'mech')
}
