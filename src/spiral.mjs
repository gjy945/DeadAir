import {
  tideWindow,
  tideHint,
  flowStart,
  cablePattern,
  dialPhase,
  onStair,
  roadDistance,
  span,
  turns,
  floorNumber,
  landings,
} from '../public/spiral.js'
import { clear, sight, len, path } from '../public/levels.js'
import { separation } from '../public/strata.js'
import { passage, slideBody } from '../public/pursuit-space.js'
import { lose } from './phenomena.mjs'
import { dazzle, senses, towards } from './perception.mjs'
import { pose, resetInstinct } from './instinct.mjs'

const live = (p) => p.ready && !p.out && !p.down
const station = (g, n, channel = 0) => g.map.items.find((o) => o.n === n && o.channel === channel)
export function prepareTide(g) {
  const s = g.state
  s.flow = flowStart(s.nonce)
  s.beam = 0
  delete s.tuning
  delete s.cable
  delete s.winches
}
function complete(g, o) {
  const s = g.state
  if (s.done.includes(o.n)) return
  s.done.push(o.n)
  s.anchor = o.id
  for (const p of g.players) p.safe = { x: 26, z: 39, baseY: o.baseY }
  s.open = s.done.length === 7
  const message = [
    '',
    '海水停在了窗外。',
    '钟停了。',
    '三根管子都在排水了。',
    '录到了，整整一盘空白。',
    '缆绳收紧了。',
    '有人回电了。',
    '潮眼熄了。',
  ]
  g.say(message[o.n] + tideHint(s), s.open ? 'unlock' : 'ok')
}
function call(g, o) {
  g.state.rattle = { x: o.x, z: o.z + 1.3, baseY: o.baseY, end: g.time + 5 }
  g.state.warning = 1.5
}
export function spiralUse(g, p, o) {
  const { state: s, time: t } = g
  const say = (text, sfx = 'click') => g.say(text, sfx, p.id)
  if (o.kind === 'exit' && s.open) return false
  if (o.kind === 'exit' || s.done.includes(o.n)) {
    say(tideHint(s))
    return true
  }
  // 各层独立，队友可以在下面先做另一台，回档只恢复完成态。
  switch (o.n) {
    case 1:
      if (o.channel === tideWindow(s.nonce)) complete(g, o)
      else {
        call(g, o)
        say('窗那头有人敲玻璃！换另一间。', 'glass')
      }
      break
    case 2:
      if (Math.abs(dialPhase(t, s.nonce)) < 0.36) complete(g, o)
      else say('没卡住。等钟摆过正中。', 'wood')
      break
    case 3:
      s.flow ^= [3, 7, 6][o.channel]
      if (s.flow === 7) complete(g, o)
      else say('水管　' + [1, 2, 4].map((b) => (s.flow & b ? '通' : '堵')).join(' · '), 'water')
      break
    case 4:
      if (!o.channel) {
        if (!s.tuning) {
          s.tuning = { id: p.id, at: t }
          g.say('开始录音了。关灯，蹲着去走廊另一头。', 'tape')
        }
      } else if (!s.tuning) say('带子没动。先去门边按录音。')
      else if (t - s.tuning.at < 3) say('磁带才刚转起来。')
      else {
        delete s.tuning
        complete(g, o)
      }
      break
    case 5:
      if (s.winches?.channel === o.channel && s.winches.until > t) {
        say('这边还咬着。快去另一间！')
        break
      }
      if (s.winches?.until > t) {
        delete s.winches
        complete(g, o)
      } else {
        s.winches = { channel: o.channel, until: t + 6 }
        g.say('绞盘咬住了！六秒，快拉另一边！', 'creak')
      }
      break
    case 6:
      if (!s.cable) {
        const count = cablePattern(s.nonce)
        s.cable = { at: t, count, hits: 0, ready: t + count * 0.56 + 0.33, until: t + count * 0.56 + 5.33 }
        g.say('听完再回。敲几下，就按几次 F。', 'tape')
      } else if (t >= s.cable.ready && t < s.cable.until && s.cable.hits < 8) {
        s.cable.hits++
        g.say('回敲　' + s.cable.hits, 'wood')
        s.cable.until = t + 1.6
      }
      break
    case 7:
      say('退到三米外，拿手电照着蓝球。')
      break
  }
  return true
}
export function spiralTick(g, dt) {
  const { state: s, time: t } = g
  const players = g.players.filter(live)
  if (s.tuning) {
    const room = station(g, 4)
    if (
      !players.some((p) => p.id === s.tuning.id) ||
      players.some(
        (p) => p.x < 24.05 && Math.abs(p.baseY - room.baseY) < 1.3 && (p.gait > 1 || p.light || p.lift > 0.1),
      )
    ) {
      delete s.tuning
      call(g, station(g, 4, 1))
      g.say('磁带里有杂音，门边的录音键弹起来了。', 'lock')
    }
  }
  if (s.winches?.until <= t) {
    delete s.winches
    g.say('缆绳滑脱了。', 'creak')
  }
  if (s.cable?.until <= t) {
    const c = s.cable
    delete s.cable
    if (c.count === c.hits) complete(g, station(g, 6))
    else {
      call(g, station(g, 6))
      g.say('回电次数不对，按 F 再听。', 'alarm')
    }
  }
  if (!s.done.includes(7)) {
    const orb = station(g, 7)
    const focus = players.some((p) => {
      const d = len(p, orb)
      return (
        p.light &&
        Math.abs(p.baseY - orb.baseY) < 1.2 &&
        d >= 3 &&
        d <= 8 &&
        sight(p, orb) > 0.984 &&
        Math.abs(p.pitch) < 0.23 &&
        clear(g.map, p, orb)
      )
    })
    s.beam = Math.max(0, Math.min(1, s.beam + dt * (focus ? 0.48 : -0.72)))
    if (s.beam >= 1) complete(g, orb)
  }
  for (const p of players) {
    if (!p.baseY && p.lift < 1) {
      p.immune = 0
      lose(g, p, '落进了井底。', 'impact')
      continue
    }
    const floor = floorNumber(p)
    if (p.tideFloor === floor || p.lift > 0 || len(p, { x: 26, z: 39 }) > 4.3) continue
    p.tideFloor = floor
    const n = landings.indexOf(floor) + 1
    if (n && !s.done.includes(n)) {
      const hint = tideHint({ done: landings.map((_, i) => i + 1).filter((k) => k !== n) })
      g.say(hint, 'creak', p.id)
    } else if (floor === turns) g.say(tideHint(s), 'water', p.id)
  }
}

// 四个固定领地，跨层只沿实梯行走。寻路目标截到梯道前方一段，避免在同一 XZ 误走整圈。
export function shaftPack(g) {
  g.echoes = []
  for (const [i, home] of [1.1, 6.92, 12.85, 18.94].entries()) {
    const actor = i ? {} : g
    actor.enemy = { ...onStair(home * span), mode: 'walk', yaw: Math.PI, active: true }
    actor.home = home * span
    resetInstinct(actor)
    if (i) g.echoes.push(actor)
  }
}
const fixed = (p) => ({ x: p.x, z: p.z, baseY: p.baseY })
function seek(g, a, dest, speed, dt) {
  const e = a.enemy,
    b = a.brain
  let target = dest
  const start = roadDistance(e),
    end = roadDistance(dest)
  if (Math.abs(start - end) > 24) target = onStair(start + Math.sign(end - start) * 19)
  if (passage(g.map, e, target)) {
    b.steps = null
  } else {
    if (!b.steps || b.repath < g.time || separation(b.goal, target) > 2) {
      b.steps = path(g.map, e, target, true) || []
      b.repath = g.time + 0.54
      b.goal = fixed(target)
    }
    while (b.steps.length && separation(e, b.steps[0]) < 0.16) b.steps.shift()
    if (!b.steps.length) return
    target = b.steps[0]
  }
  const d = len(e, target)
  if (d < 0.035) return
  e.yaw = towards(e, target)
  const v = Math.min(1, (speed * dt) / d)
  const x = e.x,
    z = e.z
  slideBody(g.map, e, (target.x - e.x) * v, (target.z - e.z) * v)
  b.walk += Math.hypot(e.x - x, e.z - z) / 0.77
  e.foot = Math.floor(b.walk)
}
export function stairHunt(g, dt) {
  const { map, time: t } = g
  const players = g.players.filter((p) => live(p) && !p.immune && p.baseY > 0)
  for (const a of [g, ...g.echoes]) {
    const b = a.brain,
      e = a.enemy
    e.active = true
    const nearby = players
      .filter((p) => Math.abs(p.baseY - e.baseY) < 4.65 && Math.abs(roadDistance(p) - roadDistance(e)) < 36)
      .sort((p, q) => separation(e, p) - separation(e, q))
    const observer = { map, enemy: e, brain: b, time: t, idx: g.idx }
    if (dazzle(observer, nearby)) {
      const origin = nearby.find((p) => p.light) || nearby[0]
      b.retreatTo = onStair(roadDistance(e) + (roadDistance(origin) < roadDistance(e) ? 21 : -21))
      // In a narrow flight retreating along the route puts the hound
      // directly in front of the runner. Give it time to regain its sight
      // before it can turn and bite, including on the last landing.
      b.recoverUntil = b.fleeUntil + 3.6
      b.last = null
    }
    if (b.fleeUntil > t || b.leave > t) {
      e.mode = 'walk'
      delete e.pursuing
      pose(a === g ? g : { enemy: e, time: t }, 'retreat')
      seek(g, a, b.retreatTo, 3.85, dt)
      continue
    }
    if (b.recoverUntil > t) {
      e.mode = 'still'
      pose(observer, 'retreat')
      continue
    }
    const decoy = g.state.rattle
    let seen = nearby.find((p) => senses(observer, p))
    const sound = nearby.find(
      (p) =>
        p.gait >= 2 &&
        separation(e, p) < (p.gait === 3 ? 16 : 7.6) &&
        Math.abs(roadDistance(p) - roadDistance(e)) < 19,
    )
    const lure =
      decoy?.end > t && separation(e, decoy) < 18 && Math.abs(roadDistance(e) - roadDistance(decoy)) < 27
    if (lure && decoy.caller && (!seen || separation(e, seen) > 2.8)) {
      const caller = players.find((p) => p.id === decoy.caller)
      if (caller?.knock) caller.knock.drew = true
      if (seen?.id !== decoy.caller) seen = null
    }
    if (seen && separation(e, seen) < 0.91 && lose(g, seen, '被拖进了楼梯下。', 'scare')) {
      b.last = null
      b.leave = t + 7
      b.retreatTo = onStair(roadDistance(e) + 21)
      e.mode = 'walk'
      delete e.pursuing
      continue
    }
    if (seen) {
      if (e.mode !== 'hunt' || e.pursuing !== seen.id) {
        e.cryAt = t
        e.cryTarget = seen.id
      }
      e.mode = 'hunt'
      e.pursuing = seen.id
      pose(observer, 'gallop')
      b.last = fixed(seen)
      b.inspect = 0
      b.expire = t + 12
    } else if (lure || sound) {
      const src = lure ? decoy : sound
      b.last = fixed(src)
      b.inspect = 0
      b.expire = t + 10
      if (lure || !e.pursuing) {
        delete e.pursuing
        e.mode = 'walk'
        pose(observer, 'lure')
      }
    }
    if (b.last) {
      if (!seen && (separation(e, b.last) < 0.58 || t >= b.expire)) {
        if (!b.inspect) b.inspect = t + 3.3 + Math.abs(Math.sin(a.home))
        e.mode = 'search'
        delete e.pursuing
        pose(observer, 'search')
        e.yaw += dt * Math.sin(t * 2)
        if (t > b.inspect) {
          b.last = null
          b.leave = t + 6
          b.retreatTo = onStair(roadDistance(e) + 18)
        }
      } else seek(g, a, b.last, e.mode === 'hunt' ? 4.62 : 2.59, dt)
      continue
    }
    e.mode = 'walk'
    delete e.pursuing
    pose(observer, 'walk')
    if (!nearby.length && Math.abs(roadDistance(e) - a.home) < 12) {
      e.mode = 'still'
      continue
    }
    b.patrol ??= a.home - 10
    if (separation(e, onStair(b.patrol)) < 0.35) b.patrol = b.patrol < a.home ? a.home + 10 : a.home - 10
    seek(g, a, onStair(b.patrol), 1.25, dt)
  }
}
