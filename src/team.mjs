import { officeSentries } from '../public/office.js'
import { sentries } from '../public/suburb.js'
import { bodyFits } from '../public/pursuit-space.js'
import { len, clear, tile, point } from '../public/levels.js'

// 图纸记录队员去过的位置，只用于展示与安全点。机关结果在房间内共享。
export function beginSurvey(g) {
  const s = g.state
  s.waiting = false
  for (const p of g.players) {
    p.scan = 0
    p.visitor = !p.ready
  }
}
export function readStation(g, p) {
  const s = g.state
  if (s.stage < 0 || s.open || p.down || p.out || p.hidden != null || p.visitor || !p.ready) return
  const z = g.map.zones[s.stage]
  for (const a of z.sites) {
    if ((p.scan >> a.site) & 1 || Math.abs(a.x - p.x) > 2.7 || Math.abs(a.z - p.z) > 2.7) continue
    if (len(p, a) < 2.7 && clear(g.map, p, a)) {
      p.scan |= 1 << a.site
      if (!g.solo && g.players.length > 1) p.safe = point(a.i, a.j)
    }
  }
}
export function strength(g) {
  return Math.max(0, g.players.filter((p) => p.ready && !p.out).length - 1)
}
import { resetInstinct } from './instinct.mjs'
function ghost(g, k) {
  const actor = Object.create(g)
  const far =
    g.map.l.outdoor || g.state.film
      ? []
      : g.map.paths.filter(
          (a) =>
            a.i < g.map.core.w - 1 &&
            a.j < g.map.core.h &&
            len(a, g.map.spawn) > 17 &&
            (!g.map.space || bodyFits(g.map, a.x, a.z)),
        )
  const start = g.state.film
    ? point(...officeSentries[k])
    : g.map.l.outdoor
      ? point(...sentries[k])
      : far[(31 * k + 17) % far.length] || g.map.spawn
  Object.assign(actor, {
    owner: g,
    enemy: { ...start, yaw: Math.PI, mode: 'gone', active: false },
    alert: 0,
    focus: null,
    route: [],
    repath: 0,
    patrol: null,
    target: null,
    patrolUntil: 0,
    sleep: 8 + k * 4,
    huntTime: 0,
    gasp: 0,
    spareUntil: 0,
  })
  resetInstinct(actor)
  return actor
}
// 每多一名活跃队员，就追加一路独立的听觉、巡逻、视线、追踪和恢复状态。
export function crew(g, dt) {
  const players = g.players.filter((p) => p.ready && !p.out)
  if (!players.length) return
  const count = g.state.film ? officeSentries.length : g.map.l.outdoor ? sentries.length : players.length
  while (g.echoes.length < count - 1) g.echoes.push(ghost(g, g.echoes.length + 1))
  g.echoes.length = count - 1
  g.focus = players[0].id
  const pack = [g, ...g.echoes]
  for (let i = 0; i < pack.length; i++) {
    const actor = pack[i]
    actor.focus = players[i % players.length].id
    actor.enemy.focus = actor.focus
    if (i) {
      actor.sleep -= dt
      actor.alert = Math.max(g.alert, actor.alert - dt)
    }
    if (actor.sleep > 0) continue
    if (actor.gasp > 0) {
      actor.gasp -= dt
      actor.enemy.mode = 'recoil'
      continue
    }
    if ((g.map.l.outdoor || g.state.film) && !actor.huntTime && players.every((p) => len(p, actor.enemy) > 68)) {
      actor.enemy.active = true
      actor.enemy.mode = 'still'
      continue
    }
    actor.track(dt)
  }
}
export function pulse(g, p) {
  const duration = 48 + 6 * strength(g)
  g.state.charge = g.time + duration
  for (const q of g.players) q.capacitor = duration
  // G 是本作的设备。只有趋光实体会被吸引，闪光绝不冻结全体敌人。
  if (g.idx === 6 || g.idx === 7) {
    let at = { x: p.x, z: p.z }
    for (let i = 1; i <= 32; i++) {
      const aim = { x: p.x - Math.sin(p.yaw) * i * 0.24, z: p.z - Math.cos(p.yaw) * i * 0.24 }
      if (g.map.collision(aim.x, aim.z) || !clear(g.map, p, aim)) break
      at = aim
    }
    g.state.beacon = { ...at, end: g.time + 5.4 }
    g.say('诱光灯已落地，关手电离开。', 'pulse')
  } else {
    if (g.idx !== 9) p.flash = 0.26
    g.say('', 'pulse', p.id)
  }
}
