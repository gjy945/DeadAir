import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { move, len } from '../public/levels.js'
import { Prediction, follow } from '../public/prediction.js'
import { readFileSync } from 'node:fs'
import { hearCry } from '../public/cries.js'

function setup() {
  const g = new Game({ level: 0, solo: true })
  const p = g.add('跑动')
  g.input(p, { type: 'start' })
  g.input(p, { type: 'ready', level: 0 })
  const prediction = new Prediction()
  const k = { side: 0, fwd: 1, run: true, yaw: 0, pitch: 0 }
  return { g, p, prediction, k }
}
test('60、120、144 Hz 渲染下，15 Hz 回包不改当帧坐标，跳起不回弹，落地只计一次', () => {
  for (const fps of [60, 120, 144]) {
    const { g, p, prediction, k } = setup()
    let local = { ...p },
      apex = 0,
      land = 0,
      prior = 0
    const dt = 1 / fps
    let packets = 0
    for (let i = 0; i < fps; i++) {
      const now = 1000 * i * dt
      if (Math.floor((i * 30) / fps) >= packets) {
        const entry = prediction.input(k, now)
        g.input(p, { type: 'keys', level: 0, ...entry })
        if (packets === 1) {
          assert.ok(prediction.takeOff(g.map, local, k))
          g.input(p, { type: 'jump', level: 0 })
        }
        move(g.map, p, k, 1 / 30)
        packets++
        if (packets % 2 === 0) {
          const received = prediction.receive(g.map, local, p, now, true)
          assert.equal(len(local, received), 0)
          assert.equal(local.lift, received.lift)
          local = received
        }
      }
      prediction.advance(g.map, local, k, dt)
      assert.ok(local.z <= (prior || p.z + 1))
      prior = local.z
      apex = Math.max(apex, local.lift)
      if (local.landings === 1 && !land) land = (i + 1 - Math.ceil(fps / 30)) * dt
    }
    assert.ok(apex > 0.52 && apex < 0.53)
    assert.ok(land >= 0.46 && land <= 0.49)
    assert.equal(local.landings, 1)
    assert.equal(p.landings, 1)
    assert.ok(len(local, p) < 0.15)
  }
})
test('观战跨过角度边界只走短弧，换人或远距离传送不穿墙补帧', () => {
  const a = { id: 1, x: 1, z: 2, yaw: Math.PI - 0.1 }
  const b = { ...a, x: 2, yaw: -Math.PI + 0.1 }
  const q = follow(a, b, 1000 / 30)
  assert.equal(q.x, 1.5)
  assert.ok(Math.abs(q.yaw - Math.PI) < 0.001)
  assert.equal(follow(a, { ...b, id: 2 }, 1).x, 2)
  assert.equal(follow(a, { ...b, x: 10 }, 1).x, 10)
})
test('十层各有独立声线，同一追击的快照只播放一次，方向和遮挡影响响度', () => {
  const lengths = new Set()
  for (let idx = 0; idx < 10; idx++) {
    const data = readFileSync(new URL('../public/audio/field/cry' + idx + '.ogg', import.meta.url))
    lengths.add(data.length)
    assert.equal(data.toString('ascii', 0, 4), 'OggS')
    assert.ok(data.length > 3000)
    const plays = []
    const sound = { cries: [], play: (...args) => plays.push(args) }
    const fire = (at, visible) =>
      hearCry(sound, { idx }, { id: 2 }, { cryAt: at, cryTarget: 2 }, 0, at + 0.1, -0.8, 7, visible)
    fire(1, true)
    fire(1, true)
    assert.equal(plays.length, 2)
    assert.equal(plays[0][0], 'cry' + idx)
    fire(8, false)
    assert.equal(plays[0][3], -0.8)
    assert.ok(plays[2][1] < plays[0][1])
  }
  assert.equal(lengths.size, 10)
})
