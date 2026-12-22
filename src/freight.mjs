import {
  crossingAt,
  dispatchCode,
  freightReady,
  finishLine,
  railPoint,
  stopMetres,
  stations,
  cargoClue,
  runaway,
} from '../public/freight.js'
import { clear, len, sight } from '../public/levels.js'
import { rememberTarget } from './search.mjs'

export function consignment() {
  return { distance: 0, stop: 0, step: 0, recording: 0, moving: false }
}
export function restoreFreight(s, shift) {
  const f = shift.freight
  if (!freightReady(s)) return
  // A north door already unlocked in the original Rev 4 save stays unlocked.
  if (!f && shift.open === true) {
    s.freight.distance = finishLine
    s.freight.stop = stations.length
    s.open = true
    return
  }
  if (
    !f ||
    !Number.isInteger(f.stop) ||
    f.stop < 0 ||
    f.stop > stations.length ||
    !Number.isFinite(f.distance)
  )
    return
  const start = stopMetres[f.stop - 1] ?? 0
  if (f.distance < start || f.distance > stopMetres[f.stop]) return
  Object.assign(s.freight, { stop: f.stop, distance: f.distance })
  s.open = shift.open === true && f.distance === finishLine
}
function alarm(g, p, message) {
  g.state.warning = 2
  g.say(message, 'alarm')
  for (const a of [g, ...g.echoes])
    if (a.enemy.active && len(a.enemy, p) < 48) {
      rememberTarget(a, p, true)
      a.repath = 0
    }
}
function depart(g) {
  const f = g.state.freight
  f.stop++
  f.step = f.recording = 0
  f.last = null
  const next = stations[f.stop]?.[0]
  g.say(
    !next
      ? '回执撕掉了。跟车回北门。'
      : runaway(f.stop)
        ? '刹不住了！去' + next + '接车。'
        : '吊箱放行。下一站，' + next + '。',
    'unlock',
  )
}
export function workPanel(g, p, o) {
  const s = g.state,
    f = s.freight,
    k = o.station,
    b = o.button
  if (!freightReady(s) || f.stop !== k || f.distance < stopMetres[k]) {
    g.say(f.stop > k ? '这批货已经走了。' : '吊箱还没进站。', 'click', p.id)
    return true
  }
  // A switch has a mechanical return time shared by every peer.
  if (f.last != null && g.time - f.last < 0.19) return true
  f.last = g.time
  f.pressed = b
  if (k === 5 && b === 1) {
    if (!f.recording) {
      f.recording = 3
      g.say('开始录音，关灯，别走动。', 'tape')
    }
    return true
  }
  const code = dispatchCode(s.nonce)
  const orders = [
    [code.weight],
    [1, 0],
    code.taps,
    [1, 0],
    [code.track],
    [],
    [code.phase, (code.phase + 1) % 3, (code.phase + 2) % 3],
    [1, 2],
  ]
  if (orders[k][f.step] !== b) {
    f.step = f.recording = 0
    alarm(
      g,
      p,
      [
        '超磅，秤已归零。',
        '管线反压。先开旁通。',
        '管子里传来了第四声。重敲。',
        '水里有电！先接地。',
        '货签不符，退回原道。',
        '录进了警铃声。',
        '接反了，三相跳闸。',
        '签名又多了一笔。别盖章。',
      ][k],
    )
    return true
  }
  if (++f.step === orders[k].length) depart(g)
  else g.say(cargoClue(s), k === 2 ? 'clank' : 'click')
  return true
}

export function freightTick(g, dt) {
  const s = g.state,
    f = s.freight
  if (!freightReady(s) || f.distance >= finishLine) return
  const here = railPoint(f.distance)
  const present = g.players.filter(
    (p) => p.ready && !p.down && !p.out && p.hidden == null && len(p, here) < 11 && clear(g.map, p, here),
  )
  const goal = stopMetres[f.stop]
  if (f.distance >= goal) {
    if (f.recording) {
      if (!present.length || present.some((p) => p.light || p.gait > 1 || p.lift > 0)) {
        f.recording = 0
        g.say('录进了杂音。关灯，站稳再试。', 'lock')
      } else if ((f.recording = Math.max(0, f.recording - dt)) === 0) depart(g)
    }
    return
  }
  const free = runaway(f.stop)
  f.moving = free || present.length > 0
  if (!f.moving) return
  // The photocell drives the overhead hoist off the last battery during a cut.
  const lit = present.some((p) => p.light && sight(p, here) > 0.84)
  const zone = crossingAt(f)
  if (zone && f.distance >= zone.at) {
    const clearToMove =
      zone.leg === 1
        ? present.some((p) => p.low)
        : zone.leg === 2
          ? present.every((p) => p.gait !== 3 && !p.lift)
          : zone.leg === 3
            ? lit || present.some((p) => len(p, here) < 1.7)
            : present.some((p) => (p.x - here.x) * here.dx + (p.z - here.z) * here.dz < -0.6)
    if (!clearToMove) {
      f.moving = false
      if (f.trip !== zone.leg) {
        f.trip = zone.leg
        alarm(g, present[0], zone.sign + '！' + zone.cue + '。')
      }
      return
    }
  }
  const lead = present.some((p) => (p.x - here.x) * here.dx + (p.z - here.z) * here.dz > 2)
  const pace =
    zone && zone.leg === 1 ? 1.13 : free ? 3.6 : s.blackout ? (lit ? 2.32 : 1.27) : lead ? 2.32 : 2.03
  const old = f.distance
  f.distance = Math.min(goal, f.distance + dt * pace)
  if (f.distance >= goal) {
    f.moving = false
    if (goal === finishLine) {
      s.nextCut = Math.min(s.nextCut, g.time + 14)
      g.say('吊箱已归库。北门断电后才能拉开。', 'slam')
    } else g.say(stations[f.stop][0] + '。' + cargoClue(s), 'tape')
  } else if (Math.floor(old / 65) !== Math.floor(f.distance / 65)) {
    // A moving empty chain makes noise locally. Nobody gains knowledge of
    // players at the other end of the building or behind a distant wall.
    for (const a of [g, ...g.echoes])
      if (a.enemy.active && a.enemy.mode !== 'hunt' && len(a.enemy, here) < 34) {
        a.patrol = { x: here.x, z: here.z }
        a.repath = 0
      }
  }
}
