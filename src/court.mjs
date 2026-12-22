import {
  near,
  courtHint,
  phone,
  hour,
  print,
  closePane,
  masks,
  central,
  table,
  point,
  startWindow,
  withinCourt,
} from '../public/court.js'
import { sight, len, clear } from '../public/levels.js'
import { lose } from './phenomena.mjs'

const alive = (p) => p.ready && !p.down && !p.out
const find = (g, k) => g.map.items.find((o) => o.action === k)
export function initCourt(g) {
  const m = g.map
  m.openDoor = false
  const loc = (k) => {
    const { x, z, baseY } = find(g, k)
    return { x, z, baseY }
  }
  g.state.court = {
    time: 0,
    open: false,
    lights: 5,
    dial: 12,
    blind: 0,
    armed: false,
    cart: -1,
    carrier: 0,
    panel: loc('switch'),
    watch: loc('expose'),
    changes: [],
    shades: [],
    expiry: 155,
  }
  // A shadow starts on a real landing and follows the same corners as the players.
  for (const [f, side] of [
    [1, 0],
    [3, 0],
    [4, 2],
    [6, 1],
    [7, 0],
  ]) {
    const floor = m.floors[f],
      wing = floor.wings[side]
    const i = wing.begin + (f === 3 ? 17 : 6),
      a = floor.route[i]
    g.state.court.shades.push({
      x: a.x,
      z: a.z,
      baseY: a.baseY,
      f,
      side,
      i,
      along: i,
      yaw: 0,
      mode: 'idle',
      until: -1,
    })
  }
}
const pieces = ['远山', '海边', '倒过来的海']
export const caption = (s) => pieces[print(s.nonce)]
export function courtPoint(g) {
  const n = g.state.done.length
  if (n <= 2) return g.map.spawn
  const o = g.map.items.find((a) => a.stage === n - 1)
  if (o.action === 'photo') return g.map.spawn
  if (o.action === 'cart') return { x: o.x + 2, z: o.z, baseY: 12 }
  return { x: o.x + Math.sin(o.rot) * 1.32, z: o.z + Math.cos(o.rot) * 1.32, baseY: o.baseY }
}
export function restoreCourt(g, v) {
  if (
    !v?.continuous ||
    v.level !== 22 ||
    v.rev !== 4 ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 0xffffffff ||
    !Array.isArray(v.done) ||
    v.done.length > 12 ||
    v.done.some((a, i) => a !== i + 1)
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    q = s.court,
    c = v.court || {},
    n = v.done.length
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = n === 12
  q.time = Number.isFinite(c.time) ? Math.max(0, Math.min(1e8, c.time)) : 0
  q.expiry = n < 2 ? q.time + 155 : 155
  q.open = g.map.openDoor = n > 2 || c.open === true
  q.lights = n > 7 ? 0 : n === 7 && Number.isInteger(c.lights) && c.lights >= 1 && c.lights < 8 ? c.lights : 5
  q.dial =
    n > 5 ? hour(s.nonce) : n === 5 && Number.isInteger(c.dial) && c.dial > 0 && c.dial <= 12 ? c.dial : 12
  q.cart = n >= 7 ? 1 : -1
  q.blind = n >= 10 ? 1 : 0
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isSafeInteger(v.deaths) ? Math.max(v.deaths, 0) : 0
}
function mark(g, msg, sound = 'switch') {
  const s = g.state,
    n = s.done.length
  s.done.push(n + 1)
  s.anchor = n
  s.open = n === 11
  for (const p of g.players) p.safe = courtPoint(g)
  g.say(msg + ' ' + courtHint(s), sound)
}
function watched(p, o, limit = 0.63) {
  const d = len(p, o)
  return sight(p, o) > limit && Math.abs((p.pitch || 0) - Math.atan2(o.baseY - p.baseY, d)) < 0.74
}
export function useCourt(g, p, o) {
  const s = g.state,
    q = s.court,
    n = s.done.length,
    seed = s.nonce
  const tell = (msg, key = 'page') => g.say(msg, key, p.id)
  if (o.action === 'door') {
    if (q.open && g.players.some((a) => alive(a) && near(a, o, 0.56))) return tell('门口有人。')
    q.open = g.map.openDoor = !q.open
    return g.say(q.open ? '住院部的门开了。' : '门关上了。', 'door')
  }
  if (n !== o.stage) return
  if (n > 0 && n < 12) {
    const holder = g.players.find((a) => a.id === q.carrier && alive(a))
    if (holder && holder !== p && (!near(p, holder, 10) || !clear(g.map, p, holder)))
      return tell('摄像机在' + holder.name + '手里，靠近才能接过来。')
  }
  q.carrier = p.id
  switch (o.action) {
    case 'camera':
      return mark(g, '磁带里还剩最后几分钟。', 'gear')
    case 'photo':
      if (sight(p, startWindow) < 0.977 || Math.abs(p.pitch) > 0.4)
        return tell('没拍全。对准映着云海的玻璃。')
      p.scopeUntil = q.time + 1.15
      return mark(g, '拍到了。窗上的云在往回飘。', 'switch')
    case 'tape':
      return mark(g, '带子里有电话铃。', 'record')
    case 'phone':
      if (o.k !== phone(seed)) {
        p.daze = 0.67
        return tell('听筒里只有我自己的声音。', 'voice')
      }
      return mark(g, '“抬头看桥，低头看钟。”', 'voice')
    case 'clock':
      if (sight(p, central) < 0.95 || Math.abs(p.pitch - Math.atan2(-8.9, len(p, central))) > 0.25)
        return tell('把镜头往下压，对准木盘中央。')
      p.scopeUntil = q.time + 1.7
      return mark(g, '照片上的时针指着 ' + hour(seed) + ' 点。', 'switch')
    case 'dial':
      q.dial = (q.dial % 12) + 1
      if (q.dial === hour(seed)) return mark(g, '钟停了。楼上传来轮子的声音。', 'metal')
      return g.say('时针拨到了 ' + q.dial + ' 点。', 'switch')
    case 'cart':
      if (q.cart < 0) {
        q.cart = 0
        g.say('病床滑出去了。那个人在跟着它走。', 'metal')
      }
      return
    case 'switch':
      q.lights ^= masks[o.k]
      if (!q.lights) return mark(g, '白灯熄了。', 'switch')
      return g.say(
        '从左到右，' + [0, 1, 2].map((k) => (q.lights & (1 << k) ? '亮' : '灭')).join('、') + '。',
        'switch',
      )
    case 'bath':
      if (p.light) return tell('手电会把底片照坏。')
      return mark(g, '显出来的是' + caption(s) + '。', 'water')
    case 'expose':
      q.armed = true
      return g.say('摄像机在录了。站在桥上，所有人都别看南窗。', 'switch')
    case 'print':
      if (o.k !== print(seed)) return tell('底片的轮廓对不上。')
      return mark(g, '照片背后粘着一截胶片。', 'page')
    case 'project':
      return mark(g, '窗里是海。听见浪声了吗？', 'motor')
    case 'exit':
      if (s.open) g.evacuate(p)
  }
}
function sentry(g, a, people, dt) {
  const q = g.state.court,
    f = g.map.floors[a.f],
    r = f.route,
    w = f.wings[a.side]
  const nearby = people.filter((p) => near(a, p, 26) && clear(g.map, p, a))
  const seen = nearby.some((p) => watched(p, a, 0.71))
  const lure = a.f === 3 && q.cart >= 0
  let target = nearby.sort((p, b) => len(p, a) - len(b, a))[0]
  if (target && !lure) {
    if (!seen || len(target, a) < 4 || target.gait === 3) {
      let best = Infinity
      for (let k = w.begin; k < w.end; k++) {
        const d = len(r[k], target)
        if (d < best) {
          best = d
          a.aim = k
        }
      }
      a.until = q.time + 4
    }
    if (seen) a.still = q.time + 1.55
    if (seen || q.time < a.still) {
      a.mode = 'still'
      return
    }
    if (len(target, a) < 1.12) {
      lose(g, target, '被转角的影子拖走。', 'scare')
      return
    }
    if (a.until > q.time) target.chased = true
  }
  const hunt = a.until > q.time && !lure
  a.mode = hunt ? 'hunt' : lure ? 'lured' : 'idle'
  const dest = lure ? w.begin + 13 + Math.min(2, q.cart * 2) : hunt ? a.aim : a.i
  const delta = dest - a.along
  if (Math.abs(delta) < 0.001) return
  a.along += Math.sign(delta) * Math.min(Math.abs(delta), (dt * (hunt ? 3.92 : lure ? 5.85 : 1.21)) / 4)
  const i = Math.floor(a.along),
    u = a.along - i,
    b = r[i],
    c = r[i + 1]
  a.x = b.x + (c.x - b.x) * u
  a.z = b.z + (c.z - b.z) * u
  a.yaw = Math.atan2((c.x - b.x) * Math.sign(delta), (c.z - b.z) * Math.sign(delta))
}
export function courtTick(g, dt) {
  const s = g.state,
    q = s.court,
    people = g.players.filter(alive),
    map = g.map
  q.time += dt
  if (!people.some((p) => p.id === q.carrier)) q.carrier = people[0]?.id || 0
  if (s.done.length < 2 && q.time > q.expiry) {
    q.expiry = q.time + 155
    for (const p of people) lose(g, p, '没能在入口消失前留下影像。', 'noise')
    return
  }
  for (const p of people) {
    p.chased = false
    const forbidden = near(p, central, 2.52) || near(p, table, 2.9)
    p.daze = Math.max(0, (p.daze || 0) + dt * (forbidden ? 0.39 : -0.31))
    if (p.daze >= 1) {
      lose(g, p, '离那段音乐太近。', 'record')
      continue
    }
    const window = closePane(map, p, q, 1.83)
    p.grasp = window ? Math.min(1, (p.grasp || 0) + dt * 1.45) : 0
    if (p.grasp >= 1) lose(g, p, '被拖进了窗里。', 'scare')
  }
  if (q.cart >= 0 && q.cart < 1) {
    q.cart = Math.min(1, q.cart + dt / 6.4)
    if (q.cart === 1 && s.done.length === 6) mark(g, '病床撞上了尽头的墙。', 'metal')
  }
  if (s.done.length === 9 && q.armed) {
    const south = point(0, 26, 5)
    const canSee = people.some((p) => withinCourt(p) && watched(p, south, 0.51))
    const ready = people.some((p) => near(p, q.watch, 5))
    q.blind = Math.min(1, Math.max(0, q.blind + dt * (ready && !canSee ? 0.19 : -0.32)))
    if (q.blind === 1) mark(g, '窗帘合上了。底片上是' + caption(s) + '。', 'swish')
  }
  if (Math.floor(q.time / 6) !== Math.floor((q.time - dt) / 6)) {
    const index = (Math.floor(q.time / 6) * 7 + (s.nonce % 19)) % 19,
      a = map.windows[index]
    if (
      len(a, startWindow) > 1 &&
      !people.some((p) => near(p, a, 5) || (withinCourt(p) && watched(p, a, 0.32)))
    )
      q.changes[index] = ((q.changes[index] || 0) + 1) % 5
  }
  for (const a of q.shades) sentry(g, a, people.filter(alive), dt)
}
