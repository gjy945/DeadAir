import {
  letters,
  manifest,
  height,
  sides,
  standX,
  counters,
  gateStamp,
  airportHint,
  returnAt,
  minutes,
} from '../public/airport.js'
import { sight } from '../public/levels.js'
export function initAirport(g) {
  g.state.airport = manifest(g.state.nonce)
  g.map.boarding = false
}
export function restoreAirport(g, v) {
  if (
    !v?.continuous ||
    v.level !== 18 ||
    v.rev !== 4 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 9 ||
    v.done.some((x, i) => x !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    f = s.airport,
    n = v.done.length
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = g.map.boarding = n === 9
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isInteger(v.deaths) ? Math.max(0, v.deaths) : 0
  if (!n && v.airport?.lost === true) f.time = returnAt
  if (n === 8)
    f.count = Number.isFinite(v.airport?.count) ? Math.max(1, Math.min(1850, v.airport.count)) : 1850
  if (n >= 5) f.hand = f.clock
}
export function airportPoint(g) {
  const s = g.state,
    f = s.airport,
    x = sides[f.wing],
    other = sides[1 - f.wing]
  const [a, b] = [
    [200, 1515],
    [200, 1505],
    [550, 1496],
    [counters[f.line], 1491],
    [1100, 902],
    [x, 896],
    [x, 204],
    [1100, 220],
    [other, 224],
    [1100, 204],
  ][s.done.length]
  return { x: a, z: b, baseY: b < 1458 ? height : 0 }
}
function advance(g, line, sound = 'page') {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = g.map.boarding = s.done.length === 9
  for (const p of g.players) p.safe = airportPoint(g)
  g.say(line + ' ' + airportHint(s), sound)
}
export function useAirport(g, p, o) {
  const f = g.state.airport
  const say = (line, sound = 'switch') => g.say(line, sound, p.id)
  switch (o.n) {
    case 1:
      if (o.index !== 6 && o.index !== f.bag) return say('这只箱子的存根对不上。')
      return advance(g, '箱扣开了。', 'clank')
    case 2:
      return advance(g, '旅行社把这趟航班圈了出来。')
    case 3:
      if (o.index !== f.line) return say('票根不符。再看一眼航班号的末两位。')
      return advance(g, '登机牌上印着 ' + f.flight + '。', 'mech')
    case 5:
      if (o.index !== f.wing) return say('这边的航班屏是空的。回换乘厅看看。')
      if (Math.floor(f.hand) !== f.clock) return say('分针又动了。应当停在 ' + minutes[f.clock] + ' 分。')
      return advance(g, '钟停了。', 'switch')
    case 6:
      if (o.index !== f.wing) return say('这边没有这架飞机。')
      if (sight(p, { x: standX(f.wing, f.target), z: 145 }) < 0.985)
        return say('隔着玻璃对准对应尾号的机位。')
      return advance(g, '飞机上没有乘客。', 'tape')
    case 8:
      if (Math.floor(o.index / 3) === f.wing) return say('改签柜台在对面。')
      if (letters[o.index % 3] !== gateStamp(f)) return say('印章不对。看看休息室地面映出的字母。', 'clank')
      f.count = 1850
      return advance(g, '登机联已盖章。', 'mech')
    case 9:
      if (f.count > 1000) {
        f.count = 1000
        return g.say('时钟猛跳了一格。现在可以验票了。', 'switch')
      }
      if (g.players.some((q) => !q.out && (!q.ready || q.down || Math.hypot(q.x - 1100, q.z - 207) > 9)))
        return say('全组共用一张登机联。等大家都到 M17 再验。')
      return advance(g, '验票通过。', 'mech')
    case 10:
      return g.evacuate(p)
  }
}
export function airportTick(g, dt) {
  const s = g.state,
    f = s.airport,
    n = s.done.length
  const team = g.players.filter((p) => !p.down && !p.out && p.ready)
  const near = (x, z, r) => team.some((p) => Math.hypot(p.x - x, p.z - z) < r)
  if (n === 0 && f.time < returnAt) {
    f.time = Math.min(returnAt, f.time + dt)
    if (f.time === returnAt) g.say(airportHint(s), 'mech')
  }
  if (n === 3 && near(1100, 900, 17)) advance(g, '广播更正了登机口。', 'tape')
  if (n === 4) {
    const slow = near(sides[f.wing] + 6, 894, 1.55)
    f.hand = (f.hand + dt * (slow ? 0.26 : 0.72)) % 6
  }
  if (n === 6 && near(1100, 220, 21)) advance(g, '灯箱上只剩半行字。', 'switch')
  if (n === 8) {
    f.count -= dt * 4.9
    if (f.count <= 0) {
      f.cycle++
      f.count = 1180
      g.say('上一班已离港。登机联顺延至下一班，仍在 M17。', 'tape')
    } else if (f.count <= 1000 && f.count + dt * 4.9 > 1000) g.say(f.flight + ' 开始登机。', 'tape')
  }
}
