import { clear, len, sight } from '../public/levels.js'
import { cycle, escapes, escapeHint } from '../public/escape.js'

export function startEscape(g, save) {
  const route = escapes[g.map.episode]
  if (!route || !g.crossroads) return
  g.stageFoot = null
  const count = save?.nonce === g.state.nonce ? save.escape : 0
  const step = Number.isInteger(count) && count >= 0 && count <= route.steps.length ? count : 0
  g.state.escape = { step: [3, 5].includes(g.idx) && step === 1 ? 0 : step }
  g.landmarks = Object.fromEntries(
    g.map.items.filter((o) => o.i < g.map.core.w - 1 && o.kind !== 'field').map((o) => [o.s, o]),
  )
}

export function escapeTick(g, dt) {
  const { state: s, idx: i, time: t, landmarks: m } = g,
    r = s.escape
  if (!r || r.step >= escapes[i].steps.length) return
  const team = g.players.filter((p) => p.ready && !p.down && !p.out)
  const live = team.filter((p) => p.hidden == null)
  const by = (p, o, d = 2.5) => len(p, o) < d && clear(g.map, p, o)
  const at = (o, cond = () => true) => live.find((p) => by(p, o) && cond(p))
  const still = (p) => !p.gait && !p.lift
  function next(o) {
    Object.assign(r, { step: r.step + 1, hold: 0 })
    delete r.until
    delete r.actor
    if (o && s.stage < 0) s.anchor = o.id
    g.say(escapeHint(g.map, s), r.step === escapes[i].steps.length ? 'unlock' : 'gear')
  }
  function hold(p, seconds, o) {
    if (!p || r.actor !== p.id) r.hold = 0
    r.actor = p?.id
    if (!p) return
    r.hold += dt / seconds
    if (r.hold >= 1) next(o)
  }
  function reset(text) {
    s.escape = { step: 0 }
    g.say(text, 'lock')
  }
  const knocked = (p) => p.knock && p.knock.at > t - 0.1
  switch (i) {
    case 0:
      if (!r.step && s.done.includes(1)) next(m[1])
      else if (r.step) {
        if (s.ringback?.end > t && at(m.G)) next(m.G)
        else if (!(s.ringback?.end > t) && s.redial == null) s.redial = m[1].id
      }
      break
    case 1:
      if (!r.step && s.done.length) next(m[s.done[0]])
      else if (r.step) {
        const second = m[s.done[0] === 1 ? 2 : 1]
        if (at(second, (p) => p.flash > 0)) {
          s.blackout = 14
          next(second)
        }
      }
      break
    case 2: {
      const o = m[[2, 3, 1][r.step]]
      hold(
        at(o, (p) => still(p) && p.pitch < -0.24 && sight(p, o) > 0.68),
        1.8,
        o,
      )
      break
    }
    case 3:
      if (!r.step && at(m[3], knocked)) {
        next(m[3])
        r.until = t + 36
        g.say('发车了！', 'ignition')
      } else if (r.step && t >= r.until) reset('车开走了。回甲区重新发车。')
      else if (r.step && at(m[2])) next(m[2])
      break
    case 4: {
      const o = m[r.step ? 4 : 2]
      hold(cycle(i, t) && at(o, (p) => still(p) && !p.light), 1.65, o)
      break
    }
    case 5: {
      if (!r.step) {
        const p = at(m.D, (p) => p.originalAt > t - 0.15)
        if (p && !p.light) {
          next(m.D)
          r.actor = p.id
        } else if (p) {
          delete p.originalAt
          g.say('关灯再录，磁带怕光。', 'lock', p.id)
        }
      } else {
        const p = team.find((p) => p.id === r.actor)
        if (!p || p.light) reset('磁带被抹掉了。回到「带」重新录音。')
        else if (p.hidden == null && by(p, m[3])) next(m[3])
      }
      break
    }
    case 6:
      if (!r.step)
        hold(
          at(m[1], (p) => p.low),
          0.7,
          m[1],
        )
      else if (at(m[3])) next(m[3])
      else if (cycle(i, t)) {
        for (const p of live)
          if (!p.low && p.gait > 1 && p.immune <= 0) {
            p.strain = Math.min(1.1, p.strain + dt * 0.65)
            g.alert = Math.max(2, g.alert)
          }
      }
      break
    case 7:
      if (!r.step && at(m[3], knocked)) {
        next(m[3])
        g.alert = 7
      } else if (r.step)
        hold(
          team.find((p) => p.hidden != null),
          4,
        )
      break
    case 8:
      if (!r.step && s.done.includes(1)) next(m[1])
      else if (r.step) {
        const p = live.find((p) => sight(p, m[1]) > 0.75 && p.keys.fwd < -0.25 && p.gait && p.z > m[1].z + 2)
        if (!p) break
        if (cycle(i, t)) {
          r.hold = 0
          g.alert = 3
          break
        }
        // Only count travelled distance, never running into a seat.
        const prev = g.stageFoot
        if (prev?.id === p.id && prev.t >= t - dt * 1.5)
          r.hold += Math.max(0, Math.min(dt * 5, p.z - prev.z)) / 5
        g.stageFoot = { id: p.id, z: p.z, t }
        if (r.hold >= 1) next()
      }
      break
    case 9: {
      const o = m[[3, 1, 2][r.step]]
      if (at(o, (p) => p.echoAt > t - 0.1 && p.sonar === (r.step === 1))) next(o)
      break
    }
  }
}
