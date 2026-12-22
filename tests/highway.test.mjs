import { recordPace } from './route-pace.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { nextBreak, nextExit, breakAt, junction, report, limit, startRoad } from '../public/highway.js'
import { focusAction } from '../public/interaction.js'
import { walkable } from '../public/levels.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

function session(n, seed = 14874, save) {
  const events = []
  const g = new Game({
    level: 14,
    solo: n === 1,
    continuous: true,
    crossroads: true,
    save,
    emit: (m) => events.push(m),
  })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('驾驶员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 14 })
  return { g, team, events }
}
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 14, target })
const keys = (g, p, fwd, side = 0, yaw = 0) => g.input(p, { type: 'keys', fwd, side, yaw, level: 14 })
test('驾驶舱使用嵌入内饰和仪表盘的授权 GLB', () => {
  const model = readFileSync(new URL('../public/vehicles/night-car.glb', import.meta.url))
  assert.equal(
    createHash('sha256').update(model).digest('hex'),
    'c272098089d78c5cd9fd9f24ff50ee8acf8d932c55f2d55fc10adb6c8998966b',
  )
  const gltf = JSON.parse(model.toString('utf8', 20, 20 + model.readUInt32LE(12)))
  assert.ok(gltf.materials.some((x) => x.name === 'Dashboard'))
  assert.ok(gltf.images.every((x) => !x.uri))
})
for (const n of [1, 2, 3, 4])
  test(n + '人从点火到下车，徒步撤离，按正常输入完整通过 Level 69', () => {
    const { g, team } = session(n, 357118 + n)
    const p = team[0],
      s = g.state,
      r = s.road
    assert.ok(team.every((q) => q.seated))
    assert.ok(use(g, p))
    const dt = 1 / 30
    for (let frame = 0; frame < 30 * 1800 && !r.parked; frame++) {
      const b = nextBreak(s),
        e = nextExit(s)
      let aim = b.kind === 'shadow' || b.kind === 'wash' ? (b.lane === 0 ? 4 : 0) : b.lane
      if (b.at >= 27700) aim = e.correct ? e.sign * 5 : 0
      const k = aim - r.x - r.sideSpeed * 0.167 - r.steer * 0.68
      keys(g, p, 1, Math.abs(k) < 0.2 ? 0 : Math.sign(k))
      if (r.wet > 0.42) g.input(team.at(-1), { type: 'pulse', level: 14 })
      g.tick(dt)
      assert.equal(r.damage, 0, '里程 ' + r.distance + '，横向 ' + r.x)
    }
    assert.ok(r.parked && s.open && team.every((q) => !q.seated))
    assert.ok(r.distance >= 28600)
    const gate = g.map.exit
    for (let frame = 0; frame < 30 * 60 && g.map.episode === 14; frame++) {
      for (const q of team) {
        if (q.out || g.map.episode !== 14) continue
        const yaw = Math.atan2(q.x - gate.x, q.z - gate.z)
        keys(g, q, 1, 0, yaw)
        if (focusAction(g.map, q, s)?.o === gate) assert.ok(use(g, q))
      }
      g.tick(dt)
    }
    assert.equal(g.map.episode, 12, '步行终点 ' + p.x + ',' + p.z)
    recordPace(69, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800, g.elapsed)
    console.log(n + ' 人，' + r.distance.toFixed(0) + ' 米主路，含隧道和步行共 ' + g.elapsed.toFixed(1) + ' 秒')
  })
test('点火锁定、停车换人、副驾报路除雾、司机断线自动交接', () => {
  const {
    g,
    team: [p, q],
    events,
  } = session(2)
  const r = g.state.road
  use(g, p, 'drive/切远光')
  assert.equal(r.started, false)
  use(g, p)
  assert.equal(r.driver, p.id)
  use(g, q)
  assert.equal(r.driver, q.id)
  keys(g, q, 1)
  keys(g, p, -1, 1)
  g.tick(0.2)
  assert.ok(r.speed > 0 && Math.abs(r.x) < 0.05)
  r.wet = 0.6
  use(g, p)
  assert.equal(r.driver, q.id)
  assert.equal(r.wet, 0)
  const cue = report(g.state)
  assert.ok(cue)
  for (let i = 0; i < 2; i++) g.input(p, { type: 'ping', level: 14 })
  assert.equal(events.filter((m) => m.text?.includes(cue)).length, 1)
  g.drop(q.id)
  g.tick(0.05)
  assert.equal(r.driver, p.id)
})
test('雾中停车会引来敲窗，三次撞击全员回到里程桩，续玩不接受伪造里程', () => {
  for (const n of [1, 4]) {
    const { g, team } = session(n)
    g.state.road = startRoad(8250)
    use(g, team[0])
    const save = record(g.snapshot())
    assert.equal(save.road, 7500)
    const restored = session(n, 0, save).g
    assert.equal(restored.state.nonce, save.nonce)
    assert.equal(restored.state.road.distance, 7500)
    for (const road of [7501, -1500, 28500, '1500'])
      assert.equal(session(n, 0, { ...save, road }).g.state.road.distance, 0)
    for (let i = 0; i < 45 * 30; i++) g.tick(1 / 30)
    assert.equal(g.deaths, n)
    assert.equal(g.state.road.distance, 7500)
    assert.ok(team.every((q) => !q.out && !q.down && q.seated))
  }
})
test('远光会引来路中央的黑影，近光可从旁边通过。错过出口还有下一处', () => {
  for (const high of [false, true]) {
    const {
      g,
      team: [p],
    } = session(1)
    use(g, p)
    const s = g.state,
      b = breakAt(s, 42)
    assert.equal(b.kind, 'shadow')
    Object.assign(s.road, { distance: b.at - 0.5, x: b.lane === 0 ? 4 : 0, speed: limit, high })
    g.tick(0.04)
    assert.equal(s.road.damage, +high)
    const e = junction(s, 1 + (s.nonce & 1))
    Object.assign(s.road, { distance: e.at - 4.5, x: 0, speed: limit })
    g.tick(0.04)
    assert.equal(s.road.turn, 0)
    assert.ok(junction(s, 4 + (s.nonce & 1)).correct)
  }
})
test('隧道停车后中途加入，位置在车外且可行走', () => {
  const {
    g,
    team: [p],
  } = session(2)
  use(g, p)
  Object.assign(g.state.road, { speed: limit, turn: 1, tunnel: 1549 })
  g.tick(0.1)
  const q = g.add('后来的人')
  assert.ok(!q.seated && walkable(g.map, q.x, q.z, 0.24))
})
test('积水可以绕行或降速通过，超速涉水会失速并遮挡前窗', () => {
  for (const [x, speed, wet] of [
    [0, 25, true],
    [0, 13, false],
    [4, 25, false],
  ]) {
    const {
      g,
      team: [p],
    } = session(1)
    use(g, p)
    const s = g.state,
      b = breakAt(s, 22)
    assert.equal(b.kind, 'wash')
    Object.assign(s.road, { distance: b.at - 0.25, x: x ? (b.lane === 0 ? 4 : 0) : b.lane, speed })
    g.tick(0.04)
    assert.equal(s.road.wet > 0.9, wet)
    assert.equal(s.road.speed < speed, wet)
  }
})
