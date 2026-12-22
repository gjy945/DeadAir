import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../src/game.mjs'
import { record } from '../public/districts.js'
import { freightTick } from '../src/freight.mjs'
import { request } from '../src/actions.mjs'
import { lose } from '../src/phenomena.mjs'
import {
  crossingAt,
  crossings,
  dispatchCode,
  finishLine,
  freightBeat,
  railPoint,
  stations,
  stopMetres,
} from '../public/freight.js'
import { flood, layout, len, point, walkable } from '../public/levels.js'

const level = 10
function crew(count = 1) {
  const g = new Game({ level, continuous: true, crossroads: true, solo: count === 1 })
  for (let i = 0; i < count; i++) g.add('值班' + i)
  g.input(g.players[0], { type: 'start', level })
  for (const p of g.players) g.input(p, { type: 'ready', level })
  g.reseed(1717)
  Object.assign(g.state, { done: [2, 4, 3, 5], cells: 0 })
  return g
}
function at(g, k, distance = stopMetres[k]) {
  const f = g.state.freight
  Object.assign(f, { stop: k, distance, step: 0, recording: 0 })
  for (const p of g.players) Object.assign(p, railPoint(distance))
  return f
}
function press(g, p, k, button) {
  const o = g.map.items.find((a) => a.station === k && a.button === button)
  Object.assign(p, point(o.i, o.j), { yaw: o.rot })
  request(g, p, { type: 'use', level, target: 'use/' + o.id })
  p.yaw += Math.PI
}
test('货场所有过道连通，吊箱下每 25 厘米可通行，不能跳站', () => {
  const m = layout(level)
  assert.equal(flood(m, m.spawn).count, m.paths.length)
  assert.equal(m.items.filter((o) => o.kind === 'freight').length, stations.length * 3)
  for (let d = 0; d < finishLine; d += 0.25) {
    const { x, z } = railPoint(d)
    assert.ok(walkable(m, x, z, 0.5), '轨道占位 ' + d)
  }
  const g = crew(2)
  const f = at(g, 0, 3)
  press(g, g.players[0], 7, 1)
  assert.equal(f.step, 0)
  freightTick(g, 0.03)
  assert.ok(f.distance > 3)
  g.players[1].out = true
  const last = f.distance
  freightTick(g, 0.03)
  assert.equal(f.distance, last)
})
test('停靠点立即响应，松手转身有效，同一帧两人不能连跳两步', () => {
  const g = crew(2),
    f = at(g, 1)
  const [a, b] = g.players
  press(g, a, 1, 1)
  assert.equal(f.step, 1)
  press(g, b, 1, 0)
  assert.equal(f.stop, 1)
  for (let i = 0; i < 9; i++) g.tick(1 / 30)
  press(g, b, 1, 0)
  assert.equal(f.stop, 2)
  assert.equal(f.step, 0)
})
test('冷媒、震动、光电和逆向牵引使用不同动作，全员可交接', () => {
  for (const z of crossings) {
    const g = crew(2),
      f = at(g, z.leg, z.at)
    const [a, b] = g.players
    assert.equal(crossingAt(f), z)
    for (const p of g.players) {
      p.x += p.dx * 4
      p.z += p.dz * 4
      p.gait = 3
      p.low = p.light = false
    }
    freightTick(g, 1 / 30)
    assert.equal(f.distance, z.at)
    a.out = true
    if (z.leg === 1) b.low = true
    if (z.leg === 2) b.gait = 2
    if (z.leg === 3) Object.assign(b, { light: true, yaw: Math.atan2(b.dx, b.dz) })
    if (z.leg === 6) {
      b.x -= 6 * b.dx
      b.z -= 6 * b.dz
    }
    freightTick(g, 1 / 30)
    assert.ok(f.distance > z.at, z.sign)
  }
})
test('管道灯号和方位音共用同一拍，三秒静音录音会被队友打断', () => {
  const g = crew(2)
  const f = at(g, 2)
  assert.deepEqual(
    [0, 1, 2].map((i) => freightBeat(g.state, i * 0.82 + 0.04).button),
    dispatchCode(g.state.nonce).taps,
  )
  assert.equal(freightBeat(g.state, 3), undefined)
  at(g, 5)
  const [a, b] = g.players
  press(g, a, 5, 1)
  assert.equal(f.recording, 3)
  b.light = true
  freightTick(g, 1 / 30)
  assert.equal(f.recording, 0)
  b.light = false
  for (let i = 0; i < 10; i++) g.tick(1 / 30)
  press(g, a, 5, 1)
  for (let i = 0; i < 92; i++) freightTick(g, 1 / 30)
  assert.equal(f.stop, 6)
})
test('吊箱里程落盘，拒绝越站伪造，兼容已开门的旧存档', () => {
  const g = crew()
  const resume = (data) => new Game({ level, continuous: true, crossroads: true, save: data })
  at(g, 3, 1013.4)
  const save = JSON.parse(JSON.stringify(record(g.snapshot())))
  const restored = resume(save)
  assert.equal(restored.state.freight.distance, 1013.4)
  assert.ok(len(restored.add('重进'), railPoint(1013.4)) < 1)
  save.shift.freight.distance = finishLine
  save.shift.open = true
  const bad = resume(save)
  assert.equal(bad.state.open, false)
  assert.equal(bad.state.freight.distance, 0)
  delete save.shift.freight
  assert.equal(resume(save).state.open, true)
})
test('单人死亡与全队阵亡后从吊箱旁恢复，失控段不会越过下一站', () => {
  for (const n of [1, 4]) {
    const g = crew(n),
      f = at(g, 4, stopMetres[4] - 1)
    for (const p of g.players) {
      p.immune = 0
      lose(g, p, '倒地')
    }
    for (let i = 0; i < 155; i++) g.tick(1 / 30)
    assert.equal(f.distance, stopMetres[4])
    assert.equal(f.stop, 4)
    for (const p of g.players) {
      assert.ok(!p.out && !p.down)
      assert.ok(len(p, railPoint(f.distance)) < 2)
    }
  }
})
