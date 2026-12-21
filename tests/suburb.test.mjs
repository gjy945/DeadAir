import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { layout, point, walkable, near, path, move, len, CELL, center } from '../public/levels.js'
import { record } from '../public/districts.js'
import { bodyFits, passage } from '../public/pursuit-space.js'
import { homes, floorY } from '../public/villas.js'
import { sentries, relayOrder, tunedSide, tower, lampSignal } from '../public/suburb.js'
import { visible } from '../src/perception.mjs'

function start(count, nonce, save) {
  const g = new Game({ level: 12, continuous: true, crossroads: true, solo: count === 1, save })
  for (let i = 0; i < count; i++) g.add('街坊' + i)
  if (!save) g.reseed(nonce)
  g.input(g.players[0], { type: 'start', level: 12 })
  for (const p of g.players) {
    g.input(p, { type: 'ready', level: 12 })
    p.immune = 10000
  }
  g.sleep = 10000
  return g
}
function tick(g, n = 7) {
  for (let i = 0; i < n; i++) g.tick(1 / 30)
}
function aim(g, n, p = g.players[0]) {
  const o = g.map.items.find((o) => o.n === n)
  Object.assign(p, point(o.i, o.j), { baseY: o.baseY || 0, yaw: 0, light: false })
  assert.equal(near(g.map, p)?.id, o.id)
  return p
}
const press = (g, p) => request(g, p, { type: 'use', level: 12 })
function use(g, n, who = 0, lit = false) {
  const p = aim(g, n, g.players[who])
  p.light = lit
  if (lit) {
    p.bag[0] = 'lamp'
    p.slot = 0
  }
  assert.ok(press(g, p))
  tick(g)
}
test('郊区每户前后相通，九条楼梯上楼下楼，门楣不能穿过，五台楼上设备可达', () => {
  const m = layout(12)
  assert.equal(homes.length, 24)
  assert.ok(m.paths.length > 32000)
  for (const [i, j] of sentries) assert.ok(bodyFits(m, center(i), center(j)))
  let stairs = 0
  for (const h of homes) {
    const front = point(h.i + 3 * h.f, h.j),
      rear = point(h.i - 3 * h.f, h.j - 1)
    assert.ok(path(m, front, rear, true)?.length, '后门 ' + h.i + ',' + h.j)
    if (!h.storey) continue
    stairs++
    assert.ok(!walkable(m, center(h.i + h.f * 2), center(h.j), 0.24, false, floorY))
    const goal = { ...point(h.i, h.j - 1), baseY: floorY }
    const route = path(m, front, goal, true)
    assert.ok(route?.length)
    const actor = { ...front, stamina: 1, baseY: 0, lift: 0, vy: 0 }
    for (const target of [...route, ...route.slice(0, -1).reverse(), front]) {
      assert.ok(passage(m, actor, target, 0.24))
      actor.yaw = Math.atan2(actor.x - target.x, actor.z - target.z)
      const count = Math.ceil((len(actor, target) * 30) / 2.12)
      const dt = len(actor, target) / (2.12 * count)
      for (let i = 0; i < count; i++) move(m, actor, { fwd: 1, side: 0 }, dt)
      assert.ok(len(actor, target) < 0.01)
      assert.ok(Math.abs(actor.baseY - (target.baseY || 0)) < 0.012)
    }
  }
  assert.equal(stairs, 9)
  for (const o of m.items) {
    const p = { ...point(o.i, o.j), baseY: o.baseY || 0, yaw: 0 }
    assert.ok(walkable(m, p.x, p.z, 0.24, false, p.baseY))
    assert.equal(near(m, p)?.n, o.n)
    if (o.baseY) assert.ok(!visible(m, p, { ...p, baseY: 0 }))
  }
})
test('街灯换色、黑灯与断电共用同一状态，玩家和猎犬均不能穿过茶桌', () => {
  const m = layout(12)
  const h = homes[0],
    x = center(h.i) + 2.43,
    z = center(h.j) + 1.15
  assert.equal(bodyFits(m, x, z), false)
  assert.equal(walkable(m, x, z), false)
  assert.equal(m.occludes(x, z, 1.3), false)
  for (let nonce = 0; nonce < 2; nonce++) {
    assert.equal(lampSignal(nonce, { nonce }, 0).amber, true)
    assert.equal(lampSignal(1 - nonce, { nonce }, 0).amber, false)
    assert.equal(lampSignal(0, { nonce }, 12).strength, 0)
    assert.equal(lampSignal(1, { nonce, open: true }, 1).strength, 0)
  }
})
for (const [count, nonce] of [
  [1, 0],
  [2, 0x411],
  [4, 0x353],
]) {
  test('郊区 ' + count + ' 人从收音机到篱笆，背光、静音、回电、存档和错序', () => {
    const g = start(count, nonce),
      s = g.state,
      p = g.players[0]
    use(g, 4)
    use(g, 0)
    assert.equal(s.open, false)
    use(g, 1)
    assert.equal(s.bearer, p.id)
    use(g, 5)
    assert.ok(s.rattle.tv)
    const n = tunedSide(nonce)
    use(g, 5 - n)
    assert.deepEqual(s.done, [1])
    if (count > 1) {
      use(g, n, 1)
      assert.deepEqual(s.done, [1])
      aim(g, n, p)
      use(g, n, 1)
      assert.equal(s.bearer, g.players[1].id)
      aim(g, 6, g.players[1])
    } else use(g, n)
    use(g, 6)
    assert.equal(s.done.length, 2)
    use(g, 6, 0, true)
    assert.equal(s.done.length, 3)
    const save = JSON.parse(JSON.stringify(record(g.snapshot())))
    const resumed = start(count, 0, save)
    assert.deepEqual(resumed.state.done, s.done)
    assert.equal(resumed.players[0].baseY, floorY)
    assert.deepEqual(start(1, 0, { ...save, done: [1, 4] }).state.done, [])
    use(g, 7)
    assert.equal(s.done.length, 4)
    use(g, 8, 0, true)
    assert.ok(!s.recording)
    use(g, 8)
    assert.ok(s.recording)
    tick(g, 121)
    assert.equal(s.done.length, 5)
    for (let k = 0; k < 7 && s.done.length === 5; k++) use(g, 9)
    assert.equal(s.done.length, 6)
    const post = tower(nonce)
    use(g, post)
    tick(g, 71)
    const taps = s.replyKey.count
    for (let k = 0; k < taps; k++) use(g, post)
    tick(g, 42)
    assert.equal(s.done.length, 7)
    use(g, 4)
    assert.deepEqual(s.done, relayOrder(nonce))
    assert.ok(s.open)
    for (let i = 0; i < count; i++) {
      assert.equal(g.map.episode, 12)
      use(g, 0, i)
    }
    assert.equal(g.map.l.layer.number, 74)
  })
}
test('九只猎犬有独立位置，近处猎犬能正面看见亮灯玩家并追踪', () => {
  const g = start(1, 0),
    p = g.players[0]
  g.sleep = 0
  tick(g, 1)
  assert.equal(g.echoes.length, 8)
  for (const a of [g, ...g.echoes]) a.sleep = 0
  Object.assign(p, { ...point(80, 177), light: true, immune: 0 })
  p.bag[0] = 'lamp'
  p.slot = 0
  Object.assign(g.enemy, { ...point(80, 180), yaw: Math.PI })
  tick(g, 5)
  assert.equal(g.enemy.mode, 'hunt')
  assert.ok(g.echoes.every((a) => a.enemy.mode !== 'hunt'))
})
