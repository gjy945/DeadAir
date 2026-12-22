import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import { counters, sides, suitcase, gateStamp, letters, standX, height, returnAt } from '../public/airport.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 18, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('乘客' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 18 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 18, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 18, target })

test('永恒机场模型和四套 2K 地表材质带有可查验的离线来源', () => {
  const dir = new URL('../public/airport/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 38)
  for (const [name, v] of Object.entries(files)) {
    const b = readFileSync(new URL(name, dir))
    assert.equal(createHash('sha256').update(b).digest('hex'), v.sha256)
    assert.equal(v.license, 'CC0-1.0')
    if (!name.endsWith('.glb')) continue
    const gl = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
    assert.ok(gl.buffers.every((o) => !o.uri) && (!gl.images || gl.images.every((o) => !o.uri)))
    assert.equal(
      gl.nodes
        .filter((n) => n.mesh != null)
        .flatMap((n) => gl.meshes[n.mesh].primitives)
        .reduce((a, q) => a + gl.accessors[q.indices].count / 3, 0),
      v.triangles,
    )
  }
})
const dt = 1 / 30
test('行李认领十圈转失物招领，不能重复按键跨步', () => {
  const {
    g,
    team: [p],
  } = enter(1, 53)
  const f = g.state.airport
  Object.assign(p, { x: 194, z: 1503.7, yaw: 0 })
  assert.ok(use(g, p))
  assert.equal(g.state.done.length, 0)
  f.time = returnAt - 0.01
  g.tick(dt)
  assert.ok(!focusAction(g.map, p, g.state))
  const save = record(g.snapshot())
  const resumed = enter(1, 0, save)
  assert.equal(resumed.g.state.airport.time, returnAt)
  Object.assign(p, { x: 142, z: 1496.5, yaw: 0 })
  const key = focusAction(g.map, p, g.state).target
  assert.ok(use(g, p, key))
  p.yaw = 2.4
  assert.equal(g.state.done.length, 1)
  assert.ok(!use(g, p, key))
  assert.equal(enter(1, 0, { ...save, done: [1, 2, 4] }).g.state.done.length, 0)
})
test('踏上步道不用按键也能移动，空中不会被拖走，验票前不能穿过登机闸', () => {
  const {
    g,
    team: [p],
  } = enter(1, 71)
  Object.assign(p, { x: 320, z: 1500 })
  for (let i = 0; i < 30; i++) g.tick(dt)
  assert.ok(Math.abs(p.x - 321.46) < 0.001)
  p.lift = 0.3
  p.vy = 1
  const x = p.x
  g.tick(dt)
  assert.equal(p.x, x)
  assert.ok(!walkable(g.map, 1100, 190, 0.24, false, height))
})
test('错过末班自动改签，分散的队员不能隔空登机', () => {
  const {
    g,
    team: [p, q],
  } = enter(2, 901)
  const s = g.state,
    f = s.airport
  s.done = [1, 2, 3, 4, 5, 6, 7, 8]
  f.count = 0.02
  Object.assign(p, { x: 1100, z: 208.7, yaw: 0, baseY: height })
  const old = focusAction(g.map, p, s).target
  g.tick(dt)
  assert.equal(f.cycle, 1)
  assert.ok(!use(g, p, old))
  assert.ok(use(g, p))
  assert.equal(f.count, 1000)
  for (let i = 0; i < 10; i++) g.tick(dt)
  assert.ok(use(g, p))
  assert.ok(!s.open)
  Object.assign(q, { x: 1101, z: 209, baseY: height })
  for (let i = 0; i < 10; i++) g.tick(dt)
  assert.ok(use(g, p))
  assert.ok(s.open)
  const back = enter(2, 0, record(g.snapshot()))
  assert.ok(back.g.map.boarding)
  assert.equal(back.g.state.airport.flight, f.flight)
})
for (const n of [1, 2, 3, 4])
  test(n + '人全程移动、扶梯、登机口变更和会合验票', () => {
    const { g, team } = enter(n, n * 71933 + 48),
      s = g.state,
      f = s.airport,
      p = team[0]
    const wait = (t) => {
      for (let i = 0; i < t * 30; i++) g.tick(dt)
    }
    function walk(x, z) {
      for (let i = 0; i < 23000; i++) {
        let reached = true
        for (const q of team) {
          const go = Math.hypot(x - q.x, z - q.z) > 0.18
          keys(g, q, x, z, +go)
          if (go) reached = false
        }
        g.tick(dt)
        if (reached) return
      }
      assert.fail('走不到 ' + [x, z] + ' 从 ' + [p.x, p.z, p.baseY, g.time, s.done.length])
    }
    const road = (...nodes) => nodes.forEach((a) => walk(...a))
    function press(step) {
      const target = focusAction(g.map, p, s)
      assert.equal(target?.o?.n, step, JSON.stringify([p.x, p.z, p.baseY, p.yaw, f, s.done]))
      assert.ok(use(g, p))
      assert.equal(s.done.length, step)
    }
    walk(200, 1503.7)
    for (let i = 0; i < 880; i++) {
      const bag = suitcase(f.bag, f.time)
      if (Math.abs(bag.x - p.x) < 0.29 && bag.z === 1502) break
      g.tick(dt)
    }
    keys(g, p, 200, 1502, 0)
    press(1)
    road([217, 1503.7], [278, 1500], [550, 1500], [550, 1495.64])
    keys(g, p, 550, 1494, 0)
    press(2)
    const counter = counters[f.line]
    road([550, 1500], [1010, 1500], [counter, 1489.8])
    keys(g, p, counter, 1488, 0)
    press(3)
    road([counter, 1491], [1099, 1491], [1099, 1448], [1100, 900])
    assert.equal(s.done.length, 4)
    assert.equal(p.baseY, height)
    const x = sides[f.wing],
      other = sides[1 - f.wing]
    walk(x, 900)
    walk(x, 895.76)
    keys(g, p, x, 894, 0)
    for (let i = 0; i < 300 && Math.floor(f.hand) !== f.clock; i++) g.tick(dt)
    press(5)
    road([x + 3, 896], [x + 3, 885], [x, 820], [x, 260], [x + 9, 235], [x + 9, 218], [x, 218], [x, 203.56])
    keys(g, p, standX(f.wing, f.target), 145, 0)
    press(6)
    road([x, 220], [1100, 220])
    assert.equal(s.done.length, 7)
    const pad = other + (letters.indexOf(gateStamp(f)) - 1) * 5
    road([1100, 224], [other, 224], [pad, 225.43])
    keys(g, p, pad, 227, 0)
    press(8)
    road([other, 220], [1100, 220], [1100, 208.57])
    keys(g, p, 1100, 207, 0)
    if (f.count > 1000) {
      assert.ok(use(g, p))
      wait(0.31)
    }
    press(9)
    walk(1100, 164.6)
    for (const q of team) {
      keys(g, q, 1100, 163, 0)
      assert.ok(use(g, q))
    }
    assert.equal(g.map.episode, campaign.next(18))
    console.log(n + ' 人 ' + g.elapsed.toFixed(1) + ' 秒 ' + f.flight + ' ' + f.wing)
    recordPace(36, g.players.length, g.elapsed)
    assert.ok(g.elapsed > 1200 && g.elapsed < 1800)
  })

test('两翼各存档点都能站立，改签中途恢复同一张登机联和倒数', () => {
  for (const seed of [32865, 33121]) {
    const { g } = enter(1, seed)
    for (let n = 0; n <= 9; n++) {
      g.state.done = Array.from({ length: n }, (_, i) => i + 1)
      g.state.airport.count = 693
      const {
        g: next,
        team: [p],
      } = enter(1, 0, record(g.snapshot()))
      assert.deepEqual(next.state.done, g.state.done)
      assert.equal(next.state.airport.wing, g.state.airport.wing)
      assert.equal(next.state.airport.flight, g.state.airport.flight)
      if (n === 8) assert.equal(next.state.airport.count, 693)
      assert.ok(walkable(next.map, p.x, p.z, 0.24, false, p.baseY), JSON.stringify([n, p.x, p.z, p.baseY]))
    }
  }
})
test('校时区只能减慢本翼分针，玻璃前核错机位不能推进', () => {
  const {
    g,
    team: [p, q],
  } = enter(2, 0)
  const s = g.state
  s.done = [1, 2, 3, 4]
  Object.assign(p, { x: 180, z: 895.8, baseY: height, yaw: 0 })
  Object.assign(q, { x: 2026, z: 894, baseY: height })
  g.tick(dt)
  const normal = s.airport.hand
  q.x = 186
  g.tick(dt)
  assert.ok(s.airport.hand - normal < normal / 2)
  assert.ok(use(g, p))
  assert.equal(s.done.length, 5)
  Object.assign(p, { x: 180, z: 203.5, yaw: 0 })
  assert.ok(use(g, p))
  assert.equal(s.done.length, 5)
  for (let i = 0; i < 8; i++) g.tick(dt)
  keys(g, p, standX(0, 0), 145, 0)
  assert.ok(use(g, p))
  assert.equal(s.done.length, 6)
})
