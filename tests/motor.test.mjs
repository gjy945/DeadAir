import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, path, move, len, near, walkable, clear } from '../public/levels.js'
import { passage } from '../public/pursuit-space.js'
import { record } from '../public/districts.js'
import { donor, rushAt, doubleFlash } from '../public/motor-ramp.js'
import { focusAction } from '../public/interaction.js'
import { Game } from '../src/game.mjs'
import { advance } from '../src/operations.mjs'
import { request } from '../src/actions.mjs'
import { rampTraffic } from '../src/motor.mjs'

function game(n) {
  const g = new Game({ level: 3, solo: n === 1 })
  for (let i = 0; i < n; i++) g.add('司机' + i)
  g.input(g.players[0], { type: 'start' })
  for (const p of g.players) g.input(p, { type: 'ready', level: 3 })
  g.state.stage = 2
  g.state.anchor = g.map.zones[2].sites[0].id
  advance(g)
  return g
}
function use(g, p, slot) {
  const o = g.map.ramp.stations[slot]
  Object.assign(p, { x: o.x + 1.2 * Math.sin(o.rot), z: o.z, yaw: o.rot, baseY: o.baseY })
  assert.ok(walkable(g.map, p.x, p.z, 0.24, false, p.baseY))
  assert.equal(near(g.map, p), o)
  const action = focusAction(g.map, p, g.state)
  g.time += 1
  request(g, p, { type: 'use', level: 3, target: action.target })
  p.yaw += 2
}
test('Level 35 走完五段坡道，楼板隔绝视线、碰撞和跨层按键', () => {
  const m = layout(3),
    p = { ...m.ramp.mouth, yaw: 0, stamina: 1 }
  const walk = (x, z) => {
    const dst = { x, z }
    for (let i = 0; i < 800 && len(p, dst) > 0.08; i++) {
      p.yaw = Math.atan2(p.x - x, p.z - z)
      const last = p.baseY
      move(m, p, { fwd: 1, side: 0, run: true }, 1 / 30)
      assert.ok(Math.abs(last - p.baseY) < 0.03)
    }
    assert.ok(len(p, dst) < 0.09, JSON.stringify(p))
  }
  walk(159, 194)
  for (let i = 1; i < 6; i++) {
    walk(159, 176)
    walk(126, 176)
    assert.equal(p.baseY, i * 4)
    walk(126, 212)
    walk(159, 212)
  }
  const low = { x: 159, z: 212, baseY: 0 }
  assert.ok(!clear(m, p, low))
  assert.ok(m.space.acoustics(p, low) >= 49)
  assert.ok(!walkable(m, 141, 193, 0.24, false, 20))
  assert.ok(!near(m, { x: 125.8, z: 185, yaw: Math.PI / 2, baseY: 8 }))
})
test('Level 35 追兵遵守走廊门、坡道宽度和屋面护栏', () => {
  const m = layout(3),
    a = { x: 186, z: 193.7 },
    b = { x: 156, z: 192, baseY: 20 }
  assert.equal(path(m, a, b, true), null)
  m.features.setDoors(m.features.doors.map((o) => o.number))
  for (const [start, end] of [
    [a, b],
    [b, a],
  ]) {
    const route = path(m, start, end, true)
    assert.ok(route?.length > 400)
    let prev = start
    for (const q of route) {
      assert.ok(passage(m, prev, q, 0.51))
      prev = q
    }
    assert.ok(len(prev, end) < 1.4)
  }
})
for (const n of [1, 4])
  test('Level 35 ' + n + ' 人共用电瓶和继电器，进度读档、逐人上车', () => {
    const g = game(n),
      [p] = g.players,
      s = g.state
    use(g, p, 3)
    assert.ok(!p.out && !s.repair)
    use(g, p, 0)
    assert.equal(s.repair, 1)
    use(g, p, 3 - donor(s))
    assert.equal(s.repair, 1)
    use(g, g.players.at(-1), donor(s))
    assert.equal(s.repair, 2)
    const save = record(g.snapshot())
    const resumed = new Game({ level: 3, save })
    assert.equal(resumed.state.repair, 2)
    assert.equal(resumed.add('回档').baseY, 12)
    const bad = new Game({ level: 3, save: { ...save, repair: 7 } })
    assert.ok(!bad.state.repair)
    use(g, p, 3)
    assert.equal(s.repair, 3)
    assert.ok(!p.out)
    use(g, p, 3)
    if (n > 1) assert.ok(p.out && !g.players[1].out)
    for (const q of g.players.slice(1)) use(g, q, 3)
    assert.ok(g.players.every((q) => q.out) || g.idx !== 3)
  })
test('双闪两次后停顿，冲车先亮灯，同层车道命中，侧身和上一层安全', () => {
  assert.deepEqual([0.05, 0.22, 0.35, 0.6, 1.4].map(doubleFlash), [true, false, true, false, false])
  const g = game(3),
    [a, b, c] = g.players
  for (const p of g.players) Object.assign(p, { x: 139, z: 211.25, baseY: 8, immune: 0 })
  b.z = 213
  c.baseY = 12
  const hits = [],
    lose = (_, p) => hits.push(p.id)
  rampTraffic(g, lose)
  const r = g.state.rush
  assert.ok(rushAt(r, g.time + 1.55).warning)
  assert.equal(hits.length, 0)
  g.time += 1.65 + (160.9 - a.x) / 12
  rampTraffic(g, lose)
  assert.deepEqual(hits, [a.id])
  g.time += 3
  rampTraffic(g, lose)
  assert.ok(!g.state.rush)
})
