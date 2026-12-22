import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import { beacon, way, drains, stops, kiosks, traffic, terminus } from '../public/city.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 17, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('乘客' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 17 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 17, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 17, target })

test('无垠城市模型和三套 2K 地表材质带有可查验的离线来源', () => {
  const dir = new URL('../public/city/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 44)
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
test('车流撞击、站牌即时锁定和连续存档', () => {
  const {
    g,
    team: [p],
  } = enter(1, 208)
  const o = g.map.items[0]
  Object.assign(p, { x: o.x, z: o.z + 1, yaw: 0 })
  const target = focusAction(g.map, p, g.state).target
  assert.ok(use(g, p, target))
  p.yaw = 3
  assert.ok(!use(g, p, target))
  assert.equal(g.state.done.length, 1)
  const save = record(g.snapshot()),
    r = enter(1, 0, save).g
  assert.deepEqual(r.state.done, [1])
  assert.equal(r.state.city.ssid, g.state.city.ssid)
  assert.ok(!enter(1, 0, { ...save, done: [1, 3] }).g.state.done.length)
  Object.assign(p, traffic(0)[4], { immune: 0 })
  g.tick(dt)
  assert.ok(p.down > 0)
})
for (const n of [1, 2, 3, 4])
  test(n + '人步行换乘，过天桥、按铃、听排水声出城', () => {
    const { g, team } = enter(n, 44 + n * 17),
      s = g.state,
      f = s.city,
      p = team[0]
    const wait = (t) => {
      for (let i = 0; i < t * 30; i++) g.tick(dt)
    }
    function walk(x, z) {
      for (let i = 0; i < 16000; i++) {
        let reached = true
        for (const q of team) {
          const go = Math.hypot(x - q.x, z - q.z) > 0.13
          keys(g, q, x, z, +go)
          if (go) reached = false
        }
        g.tick(dt)
        if (reached) return
      }
      assert.fail('走不到 ' + [x, z] + ' 从 ' + [p.x, p.z, p.baseY, g.time, g.deaths, s.done.length])
    }
    const road = (...nodes) => nodes.forEach((a) => walk(...a))
    function press(i, q = p) {
      const o = g.map.items[i]
      keys(g, q, o.x, i >= 8 && i <= 10 ? stops[f.line] + 7 : o.z, 0)
      if (i === 6) keys(g, q, beacon(s), 650, 0)
      assert.equal(focusAction(g.map, q, s)?.o?.id, i, JSON.stringify([q.x, q.z, q.baseY, q.yaw, f, s.done]))
      assert.ok(use(g, q))
    }
    walk(150, 1550.5)
    press(0)
    walk(kiosks[f.paper], 1550.5)
    press(1 + f.paper)
    road([1084, 1551], [1084, 1080], [130, 1080], [130, 1089])
    press(4)
    for (const dest of way.slice(1)) walk(...dest)
    wait(2)
    walk(825.5, 848)
    press(5)
    wait(15)
    assert.equal(s.done.length, 5)
    road([825, 840], [1220, 840])
    assert.equal(p.baseY, 9)
    press(6)
    road([1390, 840], [1547, 840], [1547, terminus - 4.74], [1550, terminus - 4.74])
    for (const q of team) {
      assert.equal(f.z, terminus)
      press(7, q)
      g.tick(dt)
    }
    assert.ok(f.moving)
    for (let i = 0; i < 2200 && f.z > stops[f.line] + 130; i++) g.tick(dt)
    assert.ok(use(g, p))
    assert.ok(f.bell)
    wait(20)
    assert.equal(s.done.length, 7)
    assert.ok(team.every((q) => !q.transit))
    road([1546, stops[f.line]], [drains[f.drain], stops[f.line]], [drains[f.drain], stops[f.line] + 6])
    press(8 + f.drain)
    road([360, stops[f.line]], [120, stops[f.line]], [120, 132], [150, 132], [150, 102.3])
    assert.equal(p.baseY, -4)
    for (const q of team) press(11, q)
    assert.equal(g.map.episode, campaign.next(17))
    console.log(n + '人 ' + g.elapsed.toFixed(1) + ' 秒')
    assert.equal(g.deaths, 0)
    recordPace(11, g.players.length, g.elapsed)
    assert.ok(g.elapsed > 1200 && g.elapsed < 1800)
  })
test('上错站可以继续乘车，漏按停车铃会到终点，乘客不能在车里跳走', () => {
  const {
      g,
      team: [p],
    } = enter(1, 32),
    s = g.state,
    f = s.city
  s.done = [1, 2, 3, 4, 5, 6]
  f.brake = 1
  const board = () => {
    Object.assign(p, { x: 1550.9, z: f.z - 3.7, yaw: -0.59 })
    assert.ok(use(g, p))
    g.tick(dt)
    assert.ok(f.moving && p.transit)
    g.input(p, { type: 'jump', level: 17 })
    assert.equal(p.vy, 0)
  }
  board()
  const saved = record(g.snapshot())
  const resumed = enter(1, 0, saved)
  assert.equal(resumed.g.state.done.length, 6)
  assert.equal(resumed.team[0].transit, false)
  assert.equal(resumed.team[0].baseY, 9)
  assert.ok(use(g, p))
  for (let i = 0; i < 950 && p.transit; i++) g.tick(dt)
  assert.equal(f.z, stops[0])
  assert.equal(s.done.length, 6)
  board()
  for (let i = 0; i < 2000 && p.transit; i++) g.tick(dt)
  assert.equal(f.z, stops.at(-1))
  assert.equal(f.line, 1)
  assert.equal(s.done.length, 7)
  assert.ok(!p.transit)
})
test('天桥上方可通行，护栏阻挡横穿，同一坐标桥下不触发桥面交互', () => {
  const {
    g,
    team: [p],
  } = enter(1, 66)
  g.state.done = [1, 2, 3, 4, 5]
  Object.assign(p, { x: 1220, z: 839, yaw: 0 })
  assert.ok(!focusAction(g.map, p, g.state))
  assert.ok(walkable(g.map, 1220, 839, 0.24, false, 9))
  assert.ok(!walkable(g.map, 1220, 837.13, 0.24, false, 9))
  p.baseY = 9
  assert.ok(use(g, p))
  assert.equal(g.state.done.length, 5)
})
