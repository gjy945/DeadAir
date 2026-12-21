import { nearbyHunt } from './pace.mjs'
import { column, encounters, rapCount, incidentAt, knocking, knockReady } from '../public/night.js'
import { clear, len, sight, near, tile, point, walkable } from '../public/levels.js'
import { rng } from '../public/districts.js'

import { resetTraces, traces } from './traces.mjs'
const apparitions = ['double', 'visitor', 'rounds', 'understudy']
export function resetNight(g) {
  if (!encounters[g.idx]) return
  resetTraces(g)
  g.dice = rng(g.state.nonce ^ 0xb52b4)
  g.nextOmen = 19 + g.dice() * 15
  g.lastOmen = null
  g.turn = 0
}
export function nightTick(g) {
  const { idx, state: s, time: t, map } = g
  if (!encounters[idx]) return
  traces(g)
  if (s.incident && s.incident.end <= t) delete s.incident
  if (s.incident || t < g.nextOmen) return
  const live = g.players.filter((p) => p.ready && !p.out && !p.down && p.hidden == null)
  if (!live.length) return
  const p = live[g.turn % live.length]
  if (nearbyHunt(g, p) || g.rest.get(p.id) > t || s.after) {
    g.nextOmen = t + 6
    return
  }
  g.turn++
  const i = tile(p.x),
    j = tile(p.z)
  const choices = []
  for (let x = i - 5; x <= i + 5; x++)
    for (let z = j - 5; z <= j + 5; z++) {
      if (x < 1 || z < 1 || x >= map.w - 1 || z >= map.h - 1) continue
      const pt = point(x, z)
      const d = len(p, pt)
      if (d > 4.2 && d < 12.8 && sight(p, pt) > 0.52 && walkable(map, pt.x, pt.z, 0.38) && clear(map, p, pt))
        choices.push(pt)
    }
  const spot = choices[Math.floor(g.dice() * choices.length)]
  const pool = encounters[idx]
  let kind = pool[+(g.dice() > 0.5)]
  if (kind === g.lastOmen && g.dice() < 0.8) kind = pool[1 - pool.indexOf(kind)]
  if (!spot && apparitions.includes(kind)) {
    g.nextOmen = t + 2.7
    return
  }
  const q = spot || { x: p.x, z: p.z }
  const short = apparitions.includes(kind)
  s.incident = {
    kind,
    at: t,
    end: t + (short ? 3.8 : 9) + g.dice() * (short ? 1.8 : 4),
    x: q.x,
    z: q.z,
    yaw: Math.atan2(p.x - q.x, p.z - q.z),
    subject: p.id,
  }
  g.nextOmen = s.incident.end + 48 + g.dice() * 61
  g.lastOmen = kind
  g.emit({ type: 'omen', kind })
}
export function nightPlayer(g, p, dt) {
  const { state: s, map, time: t } = g
  if (p.hidden != null || p.down || p.out || !p.ready) {
    delete p.action
    return
  }
  const task = map.zones[s.stage]?.task
  if (task?.type === 'negative') {
    const o = p.keys.focus && !p.gait && near(map, p)
    if (o && o.sector === s.stage && o.kind === 'field' && sight(p, o) > 0.976 && Math.abs(p.pitch) < 0.54) {
      if (p.action?.id !== o.id) p.action = { id: o.id, at: t, kind: 'negative' }
    } else delete p.action
  } else if (
    p.action &&
    (p.action.until < t ||
      p.action.stage !== s.stage ||
      (!p.action.settle && len(p, map.items[p.action.id]) > 3.2))
  ) {
    delete p.action
  }
  const q = incidentAt(s, t)
  if (!q || t - q.at < 1.55) {
    p.fixation = 0
    return
  }
  if (q.kind === 'double' && len(q, p) < 14 && sight(p, q) > 0.94 && clear(map, p, q)) {
    p.fixation = (p.fixation || 0) + dt
    if (p.fixation > 0.92) {
      p.splice = 0.66
      p.fixation = 0
      q.end = Math.min(q.end, t + 0.25)
      g.say('', 'splice', p.id)
    }
  } else if (p.fixation) p.fixation = 0
  if (len(q, p) < 16 && clear(map, p, q)) {
    const sprint = p.gait === 3
    const noisy =
      ((q.kind === 'breaker' || q.kind === 'shelves') && p.gait && !p.low) ||
      (['busbar', 'carAlarm', 'pressure', 'reply'].includes(q.kind) && sprint) ||
      ((q.kind === 'pursuit' || q.kind === 'carbon') && p.light) ||
      (q.kind === 'encore' && p.gait) ||
      (q.kind === 'reflection' && p.gait === 3)
    if (noisy) g.alert = Math.max(g.alert, 1.32)
    if (q.kind === 'blowout' && !p.low) p.strain = Math.min(0.96, p.strain + dt * (sprint ? 0.082 : 0.039))
  }
  if (q.kind === 'inspection' && p.light) {
    g.alert = Math.max(g.alert, 1.9)
  }
}
export function attempt(g, p, o, task) {
  const { time: t, state: s } = g,
    k = o.site
  const a = p.action?.id === o.id ? p.action : null
  const sound = (key, extra) => g.say('', key, p.id, extra)
  switch (task.type) {
    case 'negative':
      if (!a || !p.keys.focus || t - a.at < 1.65) {
        sound('lock')
        return false
      }
      p.splice = 0.24
      break
    case 'tide':
      if (column(t, k) > 0.31) {
        sound('water')
        p.strain = Math.min(0.82, p.strain + 0.16)
        return false
      }
      sound('valve')
      break
    case 'bleach':
      if (p.light) {
        p.action = { id: o.id, stage: s.stage, kind: 'bleach', until: t + 5 }
        sound('ping')
        return false
      }
      if (!a || a.until < t) {
        sound('lock')
        return false
      }
      sound('tape')
      break
    case 'knock':
      if (!a || a.until < t) {
        const count = rapCount(s.nonce, k)
        const f = s.field
        if (!f.reply || f.reply.at + knockReady <= t) f.reply = { at: t, id: o.id, beats: knocking(s.nonce, k) }
        const at = f.reply.at
        p.action = {
          id: o.id,
          stage: s.stage,
          kind: 'knock',
          at,
          ready: at + knockReady,
          until: at + knockReady + 8,
          n: 0,
        }
        sound('answerDoor', { count })
        return false
      }
      if (t < a.ready) {
        sound('lock')
        return false
      }
      if (!a.settle || a.settle > t) {
        sound('wood')
        a.n++
        a.settle = t + 0.95
        a.until = Math.max(a.until, a.settle + 0.2)
        return false
      }
      if (a.n !== rapCount(s.nonce, k)) {
        delete p.action
        g.alert = Math.max(g.alert, 2.7)
        s.field.leak = t + 6
        g.say('传物窗漏光了。走廊里全是翅膀声。', 'slam', p.id)
        g.alarm(p, true)
        return false
      }
      s.keyTurn = t
      g.say('舞厅钥匙从传物窗滑了出来。', 'gear')
      break
    default:
      return false
  }
  delete p.action
  return true
}
