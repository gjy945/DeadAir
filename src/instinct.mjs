import { bodyFits } from '../public/pursuit-space.js'
// 选用的实体与出处见 docs/追逐更新.md。米数、反应时间和冷却是游戏调校值。
import { len, clear, sight } from '../public/levels.js'

export function resetInstinct(g) {
  g.brain = { walk: 0, ready: 0, retreat: 0, grasp: 0, swarm: 0, rage: 0, stuck: 0 }
  for (const key of ['intent', 'since', 'foot', 'reach', 'bearing', 'pursuing', 'cryAt', 'cryTarget'])
    delete g.enemy[key]
}
export function pose(g, intent) {
  if (g.enemy.intent !== intent) {
    g.enemy.intent = intent
    g.enemy.since = g.time
  }
}
const looks = (p, e) => sight(p, e) > 0.927 && Math.abs(p.pitch) < 0.78
const toward = (e, p) => Math.atan2(p.x - e.x, p.z - e.z)
const lamp = (p) => p.light || p.flash > 0

export function senses(g, p) {
  const { idx, enemy: e } = g,
    d = len(e, p)
  if (d > 29 || !clear(g.map, e, p)) return false
  const inFront = d < 15 && Math.cos(toward(e, p) - e.yaw) > 0.45 && (!p.low || d < 6)
  if (idx === 0)
    return inFront || d < 2.3 || ((p.gait === 3 || g.alert > 0) && d < 21) || (p.gait === 2 && d < 9)
  if (idx === 2) return d < 2.1 || (d < 20 && (p.gait === 3 || p.lift > 0 || g.alert > 0))
  if (idx === 3) return d < 4 || (d < 23 && Math.cos(toward(e, p) - e.yaw) > 0.66)
  if (idx === 5) return d < 3 || lamp(p) || (g.alert > 0 && d < 16)
  if (idx === 8) return (d < 9 && !looks(p, e)) || d < 2
  if (idx === 9) return d < 2.4 || (d < 18 && (p.gait >= 2 || p.lift > 0 || g.alert > 0))
  if (idx === 1) return d < 3.4 || (d < 20 && Math.cos(toward(e, p) - e.yaw) > 0.13) || (d < 12 && g.alert > 0)
  if (idx === 4)
    return inFront || d < 2.44 || d < (g.alert > 0 ? 22 : p.gait === 3 ? 16 : p.gait === 2 ? 8 : 4.2)
  if (idx === 6) return lamp(p) || (p.gait === 3 && d < 18) || (g.alert > 0 && d < 19) || d < 6
  if (idx === 7) return lamp(p) || d < 3.45 || (d < 8 && g.state.incident?.kind === 'inspection')
  return false
}

export function strategy(g, others, seen, dt) {
  const { enemy: e, time: t, idx, brain: b, map } = g
  const chase = g.huntTime > 0 && g.target
  const plan = { dest: chase || g.patrol, speed: 1, hold: false, catch: false }
  const play = (tag, speed, mode = chase ? 'hunt' : 'walk') => {
    pose(g, tag)
    e.mode = mode
    plan.speed = speed
    plan.hold = !speed
    return plan
  }
  const p = others[0],
    d = len(e, p),
    canReach = clear(map, e, p),
    contact = p.baseY ? 1.46 : 0
  const meet = () => others.some((a) => len(a, e) < 15 && looks(a, e) && clear(map, e, a))
  const face = (a) => {
    const da = toward(e, a) - e.yaw
    e.yaw += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 11)
  }
  const call = g.state.ringback
  if (idx === 0 && call?.end > t && d > 1.75) {
    if (b.call !== call.end) {
      b.call = call.end
      g.repath = 0
    }
    // 声音把注意力留在电话旁，不能在回铃结束时自动锁定躲好的玩家。
    g.target = call
    g.huntTime = 0
    e.pursuing = null
    plan.dest = call
    const still = len(e, call) < 0.75
    if (still) e.yaw += Math.sin(t * 5) * dt * 2
    return play('answer', still ? 0 : 1.92, still ? 'search' : 'walk')
  }
  if (idx === 2) {
    // 溺影记住水花的位置，潜下后就不再追着玩家转弯。扑空后留出离开的时间。
    if (b.dive) {
      const splash = b.dive
      if (t < splash.launch) {
        face(splash)
        return play('submerge', 0, 'hunt')
      }
      if (t < splash.end && clear(map, e, splash)) {
        plan.dest = splash
        plan.catch = canReach && d < 0.97
        if (plan.catch || len(e, splash) > 0.23) return play('breach', 3.34, 'hunt')
      }
      b.dive = null
      b.rest = t + 1.82
      g.huntTime = 0
      e.pursuing = null
      g.repath = 0
    }
    if (t < b.rest) return play('surface', 0, 'search')
    if (
      seen &&
      chase &&
      (seen.gait === 3 || seen.lift > 0) &&
      t >= (b.nextDive || 0) &&
      len(e, seen) >= 4.4 &&
      len(e, seen) < 10.4 &&
      clear(map, e, seen)
    ) {
      b.dive = { x: seen.x, z: seen.z, launch: t + 0.94, end: t + 2.24 }
      b.nextDive = t + 7.5
      g.repath = 0
      face(b.dive)
      return play('submerge', 0, 'hunt')
    }
  }
  const toy = g.state.rattle
  if (toy && toy.end > t && [0, 1, 2, 3, 4, 9].includes(idx) && d > 1.7 && len(e, toy) < 24) {
    if (b.toy !== toy.end) {
      b.toy = toy.end
      g.repath = 0
    }
    plan.dest = toy
    return play('distracted', len(e, toy) < 0.8 ? 0 : 1.4, 'walk')
  }
  if ([0, 2, 3, 5, 8, 9].includes(idx)) {
    if (!chase) return play('wander', idx === 2 ? 0.52 : 0.87)
    if (idx === 8 && meet()) return play('curtain', 0, 'still')
    if (idx === 3) {
      if (t >= b.charge && t < b.brake) return play('brake', 0, 'search')
      if (t < b.charge) {
        plan.dest = b.lane
        plan.catch = canReach && d < 1.13
        return play('rush', 1.53)
      }
      if (seen && d < 12 && t > (b.next || 0)) {
        b.lane = { x: seen.x, z: seen.z }
        b.charge = t + 1.55
        b.brake = t + 2.5
        b.next = t + 4
        g.repath = 0
        return play('rev', 0.88)
      }
    }
    if (idx === 9 && p.gait <= 1 && !p.lift && d > 2.5 && g.alert <= 0) return play('listen', 0, 'search')
    if (idx === 5 && !lamp(p) && d > 3.2 && g.alert <= 0) return play('drift', 0.33, 'search')
    plan.catch = canReach && d < (contact || (idx === 2 ? 0.93 : 0.83))
    return play(
      { 0: 'wire', 2: 'wake', 3: 'axle', 5: 'ash', 8: 'mask', 9: 'reverb' }[idx],
      { 0: 1.52, 2: 1.11, 3: 0.88, 5: 1.02, 8: 1.05, 9: 1.11 }[idx],
    )
  }
  const decoy = g.state.beacon
  if (
    (idx === 6 || idx === 7) &&
    decoy &&
    t < decoy.end &&
    len(e, decoy) < 21 &&
    clear(map, e, decoy) &&
    !(idx === 6 && b.rage > t) &&
    d > 1.45
  ) {
    plan.dest = decoy
    if (b.decoy !== decoy.end) {
      g.repath = 0
      b.decoy = decoy.end
    }
    return play('lure', len(e, decoy) > 0.68 ? 1.08 : 0, 'walk')
  }
  if (idx === 1) {
    // Entity 8 直接对视只产生一次短暂退缩，不能无限定身。
    if (chase && t > b.ready && meet()) {
      b.retreat = t + 1.46
      b.ready = t + 8.5
      const a = others.find((a) => len(a, e) < 15 && looks(a, e) && clear(map, e, a))
      b.flee = toward(e, a)
      g.repath = 0
    }
    if (t < b.retreat) {
      e.yaw = b.flee
      const x = e.x - Math.sin(e.yaw) * dt * 1.1,
        z = e.z - Math.cos(e.yaw) * dt * 1.1
      if (bodyFits(map, x, z) && clear(map, e, { x, z })) {
        b.walk += Math.hypot(x - e.x, z - e.z) / 0.66
        e.foot = Math.floor(b.walk)
        e.x = x
        e.z = z
      }
      return play('flinch', 0, 'recoil')
    }
    if (!chase) return play('prowl', 0.92)
    plan.catch = d < (contact || 0.9) && canReach
    return play('gallop', 1.24)
  }
  if (idx === 4) {
    // Entity 5 先伸出最长的一只手臂，判定时重新检查门、距离和当初锁定的方向。
    if (b.grasp) {
      const prey = others.find((a) => a.id === b.victim)
      e.reach = Math.min(1, (t - b.grasp) / 0.42)
      if (t - b.grasp < 0.42) return play('reach', 0)
      plan.catch =
        !!prey && len(e, prey) <= 2.4384 && clear(map, e, prey) && Math.cos(toward(e, prey) - e.bearing) > 0.84
      plan.victim = prey
      b.grasp = 0
      b.rest = t + 0.94
      return play(plan.catch ? 'snare' : 'miss', 0)
    }
    if (t < b.rest) {
      e.reach = Math.max(0, 1 - (t - b.rest + 0.94) * 3.5)
      return play('miss', 0, 'search')
    }
    e.reach = 0
    if (d <= 2.4384 && canReach) {
      b.victim = p.id
      b.grasp = t
      e.bearing = e.yaw = toward(e, p)
      return play('reach', 0)
    }
    return chase ? play('tumble', 1.21) : play('skulk', 0.78)
  }
  if (idx === 6) {
    // Entity 3 被光源引来，但只会因逃跑或巨响发动攻击。安静对视慢退可脱身。
    if ((seen && seen.gait === 3) || (g.alert > 0 && chase)) b.rage = t + 4.8
    if (!chase) return play('dark', 0.51)
    if (b.rage > t) {
      plan.catch = d < (contact || 0.93) && canReach
      return play('chase', 1.03)
    }
    if (meet()) {
      if (seen) face(seen)
      return play('watch', 0, 'still')
    }
    if (seen && lamp(seen) && d > 1.7) return play('drawn', 0.72, 'walk')
    return play('watch', 0, 'still')
  }
  // Entity 4 由服务器同步蛾群中心，持续接触才会让玩家倒地。
  if (b.victim !== p.id) {
    b.victim = p.id
    b.swarm = 0
  }
  const touching = d < 1.48 && canReach
  b.swarm = Math.max(0, b.swarm + dt * (touching ? 1 : -1.65))
  e.reach = Math.round(Math.min(1, b.swarm / 0.98) * 100) / 100
  if (touching) {
    plan.catch = b.swarm >= 0.98
    return play('swarm', 0.46)
  }
  if (seen && lamp(seen)) g.huntTime = 2.6
  return chase ? play('flock', 1.06) : play('circle', 0.86)
}
