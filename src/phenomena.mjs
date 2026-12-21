import { rampTraffic } from './motor.mjs'
import { casualty } from './casualties.mjs'
import { point, tile, len, clear } from '../public/levels.js'
import { lanePosition, carAt, phaseAt, immersion } from '../public/features.js'
import { threatPresent, areaAlert, vanishStage } from '../public/layers.js'

export function setUp(g) {
  Object.assign(g.state, { doors: [...g.map.features.initialDoors], car: null, recordPlayer: null })
  g.map.features.setDoors(g.state.doors)
  g.eventTime = 22 + Math.random() * 15
  g.fadeTime = 0
  g.nextRush = 0
  g.fleetAt = 12
  g.usedLanes = new Set()
}
export function opened(g) {
  const s = g.state
  if (g.map.garage && s.open) {
    // 先熄灯，再让停放的车实体化。避开在场玩家、复活点和追逐者，放弃已过时的路径。
    const actors = [g, ...g.echoes]
    const bodies = [
      ...g.players,
      ...g.players.map((p) => p.safe).filter(Boolean),
      ...actors.map((a) => a.enemy),
    ]
    s.fleet = g.map.garage.safeSpawn(bodies, g.time)
    g.map.garage.setFleet(s.fleet)
    s.car = null
    for (const a of actors) {
      a.route = []
      a.repath = 0
      a.patrol = null
    }
    s.blackout = 2.75
    g.say('', 'ignition')
  }
  if (s.stage === 0) g.say(areaAlert[g.idx], 'ping')
  if (g.idx === 5 && s.stage === vanishStage) {
    g.say('铁架后面有火星。你已越过衰败区的边界。', 'glass')
    s.blackout = 3.5
  }
  if (g.idx === 8 && s.stage === vanishStage) {
    g.say('最后一排的椅面弹了起来。所有人都走了。', 'curtain')
    s.blackout = 5.8
  }
}
export function useFeature(g, p, a = g.map.features.interact(p)) {
  if (!a) return false
  const s = g.state
  if (a.kind === 'ward') {
    const open = s.doors.includes(a.number)
    if (
      open &&
      [...g.players, g.enemy, ...g.echoes.map((v) => v.enemy)].some(
        (q) =>
          ((q.ready && !q.out) || q.active) &&
          Math.abs((q.x - a.x) * a.dx + (q.z - a.z) * a.dz) < 0.52 &&
          Math.abs((q.x - a.x) * a.dz - (q.z - a.z) * a.dx) < 1.5,
      )
    ) {
      g.say('有人挡在门缝里', 'lock', p.id)
      return true
    }
    if (open) s.doors = s.doors.filter((id) => id !== a.number)
    else s.doors.push(a.number)
    g.map.features.setDoors(s.doors)
    for (const agent of [g, ...g.echoes]) {
      agent.repath = 0
      agent.route = []
    }
    g.say(a.room ? '' : open ? '防火门已关闭' : '防火门已打开，别让它跟进来', open ? 'hide' : 'door', p.id)
    return true
  }
  if (a.kind === 'fold') {
    const to = g.map.features.list[a.pair]
    if (!to || a.sector > s.stage) return false
    const target = point(to.i, to.j)
    Object.assign(p, target, {
      relocated: (p.relocated || 0) + 1,
      baseY: 0,
      lift: 0,
      vy: 0,
      gait: 0,
      immune: 4,
      keys: { side: 0, fwd: 0 },
      splice: 0.74,
    })
    g.say('磁带跳过了几秒。这还是刚才那面墙吗？', 'splice', p.id)
    return true
  }
  if (a.kind === 'tempt') {
    if (p.deaf > 0) return true
    p.deaf = 4.85
    p.splice = 0.39
    g.alert = Math.max(g.alert, 4.7)
    g.say('耳边的回声断了。', 'splice', p.id)
    return true
  }
  if (a.kind === 'gramophone') {
    const target = point(a.i, a.j)
    s.recordPlayer = { id: a.id, until: g.time + 21, ...target }
    g.say('唱片开始转动。飞蛾仍会追逐光源。', 'tape')
    return true
  }
  return false
}
export function lose(g, p, text, sfx = 'alarm') {
  if (p.down || p.out || p.immune > 0 || p.hidden != null) return false
  delete p.action
  if (g.solo) p.down = 4
  else casualty(g, p)
  p.light = false
  p.gait = 0
  p.strain = 0
  g.deaths++
  g.say(p.name + '　' + text, sfx, undefined, sfx === 'scare' ? { caught: p.id } : { fall: p.id })
  return true
}
function vehicle(g) {
  const { state: s, time: t, map } = g
  const people = g.players.filter((p) => p.ready && !p.out && !p.down && p.hidden == null && !map.ramp.contains(p.x,p.z))
  if (!s.car && s.stage >= 0 && t >= g.fleetAt) {
    g.fleetAt = t + 1.3
    let best = Infinity
    for (const p of people) {
      const zone = map.district(tile(p.x), tile(p.z))
      if (!zone) continue
      for (const a of zone.lanes) {
        if (s.fleet && !map.garage.laneClear(a)) continue
        const { d, offset } = lanePosition(a, p)
        if (
          g.usedLanes.has(a.id) ||
          d < 9 ||
          d > a.length - 2 ||
          offset > 4.4 ||
          offset >= best ||
          p.immune > 0
        )
          continue
        // 触发点旁必须有能闪出的侧道，避免在两墙夹道或复活点形成必死局。
        const escape = [1, -1].some((side) => !map.wall(tile(p.x) + side * a.dz, tile(p.z) - side * a.dx))
        if (!escape) continue
        if (!clear(map, p, { x: a.x + a.dx * Math.min(a.length, d), z: a.z + a.dz * Math.min(a.length, d) }))
          continue
        s.car = { id: a.id, at: t }
        best = offset
      }
    }
    if (s.car) {
      g.usedLanes.add(s.car.id)
      g.fleetAt = t + (s.open ? 11 : 33) + Math.random() * 18
      for (const p of people)
        if (lanePosition(map.features.lanes[s.car.id], p).offset < 6)
          g.say('引擎点火　／　远离车道', 'ignition', p.id)
    }
  }
  if (!s.car) return
  const a = map.features.lanes[s.car.id],
    car = carAt(a, s.car, t)
  if (car.d > a.length) {
    s.car = null
    return
  }
  if (car.warning) return
  for (const p of people) {
    const { d, offset } = lanePosition(a, p)
    if (offset < 1.06 && Math.abs(car.d - d) < 2.19) lose(g, p, '来不及躲开车灯', 'impact')
  }
}
export function signals(g) {
  if (g.state.beacon?.end <= g.time) delete g.state.beacon
  if (g.idx === 3) {
    vehicle(g)
    rampTraffic(g, lose)
  }
  if (g.state.recordPlayer?.until < g.time) g.state.recordPlayer = null
  // Keep the basin quiet while following the ripple route. Opening the old
  // pressure locks wakes the submerged pursuit on the long route.
  const quiet =
    g.state.escape &&
    g.state.stage < 0 &&
    ((g.idx === 2 && !g.state.done.length) || (g.idx === 0 && g.time < 32))
  const active = !quiet && threatPresent(g.idx, g.state.stage)
  if (!active) {
    g.enemy.active = false
    g.enemy.mode = 'gone'
  }
  return active
}
export function environment(g, p, dt) {
  if (p.out || p.down) return
  const { idx, map, time } = g
  p.splice = Math.max(0, p.splice - dt)
  if (p.deaf > 0) p.deaf = Math.max(0, p.deaf - dt)
  if (idx !== 2 && idx !== 5 && idx !== 6) return
  let exposed = false
  if (idx === 2) {
    const d = immersion(map, p)
    const surge = g.state.incident?.kind === 'undertow' && time - g.state.incident.at > 1.6
    exposed = (d > 0.66 && p.low) || (surge && (p.low || p.gait === 3))
    p.strain = Math.max(0, p.strain + dt * (exposed ? 0.14 : -0.28))
  } else {
    for (const a of map.features.touched(p.x, p.z)) {
      if (a.prop || phaseAt(a, time) !== 'on') continue
      const dx = p.x - a.x,
        dz = p.z - a.z
      if (Math.abs(dx * a.dx + dz * a.dz) > 0.93 || Math.abs(dx * a.dz - dz * a.dx) > 1.01) continue
      exposed = true
      break
    }
    const rate =
      idx === 5
        ? exposed
          ? 1.7
          : -0.64
        : exposed
          ? 0.52
          : p.gait === 3
            ? 0.069
            : p.gait === 1 || !p.gait
              ? -0.138
              : -0.054
    p.strain = Math.max(0, p.strain + dt * rate)
  }
  if (p.strain >= 1) {
    if (
      lose(
        g,
        p,
        idx === 6 ? '因高热失去意识' : idx === 5 ? '踩中了漏电线缆' : '在深水里呛了水',
        idx === 2 ? 'water' : 'alarm',
      )
    )
      return
    p.strain = 0.75
  }
}
