import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { changes, applyChanges } from '../public/link.js'
import { immersion, poolSurface, pump, waterDepth } from '../public/features.js'
import { move, point } from '../public/levels.js'
import { column } from '../public/night.js'
import { balanced } from '../public/sluice.js'
import { environment } from '../src/phenomena.mjs'
import { choose } from './operator.mjs'

function pool(count) {
  const g = new Game({ level: 2, solo: count === 1 })
  for (let i = 0; i < count; i++) g.add('值班员' + i)
  g.input(g.players[0], { type: 'start' })
  for (const p of g.players) g.input(p, { type: 'ready', level: 2 })
  return g
}
function pass(g, seconds) {
  for (let i = 0; i < seconds * 30; i++) g.tick(1 / 30)
}
const check = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, [a, b].join(' / '))
for (const count of [1, 2, 4])
  test('泳池 ' + count + ' 人关阀、分流、上配重，快照和续档水位一致', () => {
    const g = pool(count)
    const [p, q = p] = g.players
    const s = g.state
    const valve = (n) => g.map.items.find((o) => o.kind === 'valve' && o.n === n)
    const before = structuredClone(g.snapshot())
    g.interact(p, valve(2))
    pass(g, 1)
    const snapshot = structuredClone(g.snapshot())
    const peer = applyChanges(before, changes(before, snapshot))
    assert.ok(g.map.surfaceY > 0 && g.map.surfaceY < 0.085)
    check(poolSurface(peer.s, peer.t), g.map.surfaceY)
    const current = g.map.surfaceY
    g.interact(q, valve(2))
    pass(g, 1)
    assert.ok(g.map.surfaceY > current)
    check(s.poolFlow.at, snapshot.s.poolFlow.at)
    g.interact(q, valve(1))
    g.interact(p, valve(3))
    assert.equal(s.stage, 0)
    pass(g, 9)
    check(g.map.surfaceY, 0.3)
    const restored = new Game({
      level: 2,
      save: { ...structuredClone(s), rev: 4, level: 2, poolFlow: { to: 17 } },
    })
    check(restored.map.surfaceY, 0.3)
    const z = g.map.zones[0]
    const station = z.sites[0]
    g.interact(p, station)
    for (let i = 0; i < 60 && s.stage === 0; i++) {
      const key = choose(z.task, s.field.work[0], g.time)
      g.interact(q, station, key)
    }
    assert.equal(s.stage, 1)
    pass(g, 6)
    check(g.map.surfaceY, 0.165)
    const gate = g.map.zones[1].sites[0]
    while (column(g.time, gate.site) > 0.31) g.tick(1 / 30)
    g.interact(q, gate)
    assert.equal(s.field.latched, true)
    pass(g, 4)
    check(g.map.surfaceY, 0.11)
    g.interact(q, gate, [0, 0])
    assert.equal(s.stage, 1)
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 5; b++) if (balanced(s.nonce, [a, b])) g.interact(p, gate, [a, b])
    assert.equal(s.stage, 2)
    pass(g, 6)
    check(g.map.surfaceY, 0)
  })
test('阀门弹开时从当前水位退水，水深改变行走阻力和蹲下时的缺氧风险', () => {
  const g = pool(1),
    s = g.state,
    m = g.map,
    p = g.players[0]
  const spot = m.paths.find((a) => {
    const d = waterDepth(a.x, a.z)
    return d > 0.43 && d < 0.57
  })
  const step = () => {
    Object.assign(p, point(spot.i, spot.j), { yaw: 0, baseY: 0, low: true, strain: 0, lift: 0 })
    environment(g, p, 1)
    move(m, p, { fwd: 1, side: 0, low: true }, 1 / 30)
    return spot.z - p.z
  }
  const low = step()
  check(p.strain, 0)
  s.stage = 0
  pump(m, s, 0)
  pump(m, s, 9)
  assert.ok(step() < low && p.strain > 0)
  check(immersion(m, { ...p, baseY: 0.8 }), 0)
  check(immersion(m, { ...p, lift: 1 }), 0)
  s.stage = -1
  s.done = [2]
  pump(m, s, 10)
  const mid = poolSurface(s, 13)
  assert.ok(mid > 0.085 && mid < 0.3)
  g.interact(
    p,
    m.items.find((o) => o.kind === 'valve' && o.n === 3),
  )
  pump(m, s, 13)
  check(m.surfaceY, mid)
  check(poolSurface(s, 25), 0)
})
