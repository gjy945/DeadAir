import {
  beatAt,
  deck,
  homes,
  melody,
  townHint,
  ground,
  townRay,
  spine,
  rise,
  onPath,
} from '../public/town.js'
import { len, sight } from '../public/levels.js'
import { lose } from './phenomena.mjs'

const routes = [
  [
    [682, 1596],
    [720, 1596],
    [720, 1602],
    [682, 1602],
  ],
  [
    [198, 1446],
    [249, 1446],
  ],
  [
    [1170, 1424],
    [1212, 1424],
  ],
  [
    [192, 1018],
    [246, 1018],
  ],
  [
    [1101, 806],
    [1150, 806],
  ],
  [
    [680, 565],
    [726, 565],
  ],
  [
    [690, 202],
    [713, 202],
    [706, 161],
    [691, 174],
  ],
]
export function initTown(g) {
  g.map.townState = g.state.town = {
    doors: [],
    track: 0,
    mirror: 2,
    prop: 1,
    bridge: false,
    beat: 1,
    night: false,
    size: 1,
    actors: routes.map((r, i) => ({
      x: r[0][0],
      z: r[0][1],
      baseY: i === 6 ? deck : 0,
      yaw: Math.PI / 2,
      guard: i === 6,
      mode: 'idle',
    })),
  }
  g.puppets = routes.map(() => ({ next: 1 }))
}
export function restoreTown(g, v) {
  if (
    !v?.continuous ||
    v.level !== 16 ||
    v.rev !== 4 ||
    !v.town ||
    !Array.isArray(v.done) ||
    v.done.length > 9 ||
    v.done.some((n, i) => n !== i + 1) ||
    !Number.isInteger(v.nonce) ||
    v.nonce < 0 ||
    v.nonce > 4294967295
  )
    return
  g.reseed(v.nonce)
  const s = g.state,
    n = v.done.length,
    f = s.town
  s.done = v.done.slice()
  s.anchor = n - 1
  s.open = n === 9
  f.bridge = n >= 6
  f.size = s.open ? 0.08 : 1
  f.mirror = n >= 5 ? 0 : 2
  f.prop = n >= 8 ? 2 : 1
  if (Array.isArray(v.town.doors)) f.doors = homes.map((_, i) => i).filter((i) => v.town.doors.includes(i))
  if (n === 2 && [1, 2].includes(v.town.track)) f.track = v.town.track
  g.elapsed = Number.isFinite(v.elapsed) ? Math.max(0, v.elapsed) : 0
  g.deaths = Number.isInteger(v.deaths) ? Math.max(0, v.deaths) : 0
}
export function townPoint(g) {
  const [x, z] = [
    [702, 1608],
    [702, 1594],
    [220, 1444],
    [1190, 1420],
    [205, 1016],
    [1132, 807],
    [702, 561],
    [681, 200],
    [718, 159],
    [702, 122],
  ][g.state.done.length]
  return { x, z, baseY: ground(x, z) }
}
function done(g, text, sfx) {
  const s = g.state
  s.anchor = s.done.length
  s.done.push(s.anchor + 1)
  s.open = s.done.length === 9
  for (const p of g.players) p.safe = townPoint(g)
  g.say(text + ' ' + townHint(s), sfx)
}
function seen(map, a, p) {
  const d = len(a, p)
  return (
    d < 36 &&
    Math.abs(p.baseY - a.baseY) < 3 &&
    (p.x - a.x) * Math.sin(a.yaw) + (p.z - a.z) * Math.cos(a.yaw) > d * 0.42 &&
    townRay(map, a, p)
  )
}
function alert(a, m, p) {
  a.mode = 'chase'
  m.id = p.id
  m.last = { x: p.x, z: p.z }
  m.wait = 0
  m.memory = 12
}
export function useTown(g, p, o) {
  const s = g.state,
    f = s.town,
    n = o.n,
    i = o.house
  const hint = (text, sfx = 'click') => g.say(text, sfx, p.id)
  if (p.hidden != null) {
    p.hidden = null
    return hint('出来了。', 'creak')
  }
  if (o.kind === 'cottage') {
    const open = f.doors.includes(i)
    if (open && g.players.some((q) => !q.out && Math.abs(q.x - o.x) < 0.7 && Math.abs(q.z - o.z) < 0.4))
      return hint('门口有人。')
    f.doors = open ? f.doors.filter((j) => j !== i) : [...f.doors, i]
    return hint(open ? '门关上了。' : '门开了。', 'door')
  }
  if (o.kind === 'hide') {
    if (p.light) return hint('先关手电。')
    if (g.players.some((q) => q.hidden === o.id)) return hint('里面有人。')
    p.hidden = o.id
    p.gait = 0
    p.chased = false
    return hint('柜门合上了。', 'creak')
  }
  if (n === 10 && s.open) return g.evacuate(p)
  const m = g.puppets[6],
    guard = f.actors[6]
  if (n === 13) {
    m.bell = 16
    return g.say('铁狗转向了钟声。', 'clank')
  }
  if ((n === 11 || n === 12 ? 3 : n === 14 ? 8 : n) !== s.done.length + 1 || n === 10)
    return hint(townHint(s))
  if ((n === 7 || n === 8 || n === 14) && seen(g.map, guard, p)) {
    alert(guard, m, p)
    return g.say('铁狗看见你动了布景！', 'metal')
  }
  if (n === 1) return done(g, '照片背面画着四个拍子，最后一个拖得很长。', 'water')
  if (n === 2) {
    if (f.beat !== 4) return hint('踏板弹了回来。', 'woodFoot')
    return done(g, '键缝里夹着一条纸谱。', 'page')
  }
  if ([3, 11, 12].includes(n)) {
    if ([3, 11, 12].indexOf(n) + 1 !== melody(s)[f.track]) {
      f.track = 0
      return g.say('带子倒回开头了。', 'hiss')
    }
    if (++f.track !== 3) return g.say('录上了第' + f.track + '拍。', 'tape')
    return done(g, '第三拍后录进了一声快门。', 'mech')
  }
  if (n === 4) {
    if (sight(p, { x: 702, z: 190 }) < 0.985 || Math.abs(p.pitch - 0.136) > 0.17)
      return hint('取景框里没拍全城堡。', 'click')
    return done(g, '底片上有道白光，从东边的水塔射出来。', 'click')
  }
  if (n === 5) {
    if (sight(p, { x: 702, z: 559 }) < 0.971) return hint('镜里看不到桥头。往西北转。', 'gear')
    f.mirror = 0
    return done(g, '桥头亮起来了。', 'switch')
  }
  if (n === 6) {
    f.bridge = true
    return done(g, '脚下有玻璃。', 'clank')
  }
  if (n === 7) return done(g, '木马带动了布景台。', 'motor')
  if (n === 8 || n === 14) {
    f.prop = n === 8 ? 2 : 0
    if (n === 14) return g.say('模型的影子和底片对不上。', 'gear')
    return done(g, '王座旁的蜡烛亮了。', 'creak')
  }
  if (n === 9 && !f.invited) {
    f.invited = true
    g.say('王的影子爬上了桌。', 'voice')
  }
}
function step(g, a, target, dt, speed) {
  const dx = target.x - a.x,
    dz = target.z - a.z,
    d = Math.hypot(dx, dz)
  if (d < 0.36) return true
  const dir = Math.atan2(dx, dz)
  for (const offset of [0, 0.58, -0.58, 1.32, -1.32, 1.67, -1.67]) {
    const x = a.x + Math.sin(dir + offset) * dt * speed,
      z = a.z + Math.cos(dir + offset) * dt * speed
    if ((a.guard && z > 235) || g.map.collision(x, z, a.baseY)) continue
    a.x = x
    a.z = z
    a.baseY = ground(x, z)
    a.yaw = dir + offset
    return false
  }
  return true
}
export function townTick(g, dt) {
  const s = g.state,
    f = s.town,
    t = g.time % 240,
    night = t >= 180 && t < 233
  f.beat = beatAt(g.time)
  if (f.night !== night) g.say(night ? '音乐停了。木偶在街上。' : '天亮了。', 'switch')
  f.night = night
  const live = g.players.filter((p) => p.ready && !p.out && !p.down && p.hidden == null)
  for (const p of live) {
    p.chased = false
    if (
      p.z < 545 &&
      p.z > 240 &&
      !onPath(p.x, p.z) &&
      Math.abs(p.x - spine(p.z)) < 24 &&
      p.lift > 4 &&
      rise(p.z) - p.lift - p.baseY > 3
    )
      lose(g, p, '从玻璃桥上掉了下去。', 'impact')
  }
  for (const [i, a] of f.actors.entries()) {
    const m = g.puppets[i],
      path = routes[i]
    if (!a.guard && !night) {
      a.mode = 'idle'
      m.id = 0
      continue
    }
    if (m.bell > 0) m.bell -= dt
    const found = live
      .filter(
        (p) =>
          (!a.guard || p.id === m.id) &&
          !p.immune &&
          (seen(g.map, a, p) || (!a.guard && p.gait === 3 && len(p, a) < 11 && townRay(g.map, a, p))),
      )
      .sort((p, q) => len(a, p) - len(a, q))[0]
    if (found) {
      if (m.id !== found.id) g.say('有木头碰在一起的声音。', 'creak', found.id)
      alert(a, m, found)
      found.chased = true
      if (
        len(a, found) < 1.17 &&
        lose(g, found, a.guard ? '铁狗咬住了你的腿。' : '木偶收走了你的影子。', 'scare')
      )
        m.id = 0
    }
    if (m.id) {
      m.memory -= dt
      if (!found) a.mode = 'search'
      if (step(g, a, m.last, dt, a.guard ? 4.5 : 3.95) || m.memory < 0) {
        m.wait += dt
        a.mode = 'watch'
        a.yaw += dt * 1.45
        if (m.wait >= 4) {
          m.id = 0
          m.next = (m.next + 1) % path.length
        }
      }
    } else {
      const [x, z] = m.bell > 0 ? [726, 196] : path[m.next]
      a.mode = 'walk'
      if (step(g, a, { x, z }, dt, m.bell > 0 ? 4.2 : 1.66)) {
        if (m.bell > 0) {
          a.mode = 'watch'
          a.yaw = 2.4
        } else m.next = (m.next + 1) % path.length
      }
    }
  }
  if (f.invited && !s.open) {
    const king = { x: 702, z: 135 },
      guests = live.filter((p) => p.baseY === deck && len(p, king) < 13)
    if (!guests.length) {
      f.size = 1
      f.invited = false
      return
    }
    const watching = guests.some((p) => sight(p, king) > 0.78)
    f.size = Math.max(0.08, Math.min(4, f.size + (watching ? 0.73 : -0.44) * dt))
    if (f.size >= 4) {
      for (const p of guests) lose(g, p, '你成了王的新木偶。', 'scare')
      f.size = 1
      f.invited = false
    } else if (f.size <= 0.08) {
      f.invited = false
      done(g, '王缩得只剩一颗棋子。', 'claps')
    }
  }
}
