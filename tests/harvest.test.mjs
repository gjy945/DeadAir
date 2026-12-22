import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import { fieldSite, fieldTracks, takeAt, windSpeed, windDirection } from '../public/harvest.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 15, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('放映员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 15 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 15, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 15, target })

test('麦田道具、远景网格和 2K 材质带有可查验的离线来源', () => {
  const dir = new URL('../public/field/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 34)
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
for (const n of [1, 2, 3, 4])
  test(n + ' 人按道路徒步，风向、分渠、风干、声轨、放映和全员离场', () => {
    const { g, team } = enter(n, n * 8416),
      [p] = team,
      s = g.state,
      f = s.farm
    const [first, last] = fieldTracks
    const step = 1 / 30
    function walk(x, z) {
      for (let count = 0; count < 5000; count++) {
        let arrived = true
        for (const q of team) {
          const go = Math.hypot(q.x - x, q.z - z) > 0.18
          keys(g, q, x, z, +go)
          if (go) arrived = false
        }
        g.tick(step)
        if (arrived) return
      }
      assert.fail('走不到 ' + [x, z] + ' @ ' + team.map((q) => [q.x, q.z].join(',')) + '，阶段 ' + s.done)
    }
    function act(id) {
      const { x, z } = fieldSite(id)
      walk(x, z + (id === 2 ? 1.03 : 1.47))
      keys(g, p, x, z, 0)
      const focus = focusAction(g.map, p, s)
      assert.equal(focus?.o?.n, id, focus?.target + ' @ ' + [p.x, p.z])
      assert.ok(use(g, p))
    }
    const path = (points) => points.forEach((a) => walk(...a))
    act(1)
    path(first.slice(2, 6))
    act(10)
    assert.ok(f.shed)
    act(2)
    assert.deepEqual(s.done, [1, 2])
    walk(154, 982)
    path(first.slice(6, 11))
    for (let i = 0; i < 4 && s.done.length === 2; i++) act(3)
    assert.equal(f.vane, windDirection(s.nonce))
    path(first.slice(11, 15))
    act(takeAt(s, 4))
    assert.ok(f.release && !f.barn)
    path(first.slice(15))
    assert.ok(f.barn)
    act(5)
    walk(1094, 335)
    path(last.slice(1, 6))
    while (windSpeed(g.time) > 0.44) g.tick(step)
    act(6)
    if (!f.dry) {
      while (windSpeed(g.time) > 0.43) g.tick(step)
      act(6)
    }
    assert.ok(f.dry)
    path(last.slice(6, 11))
    assert.equal(s.done.length, 6)
    act(takeAt(s, 7))
    walk(255, 717)
    path(last.slice(11, -3))
    act(8)
    assert.equal(s.open, true)
    path(last.slice(-3))
    walk(836, 62)
    for (const q of team) {
      keys(g, q, 836, 60, 0)
      assert.ok(use(g, q))
    }
    assert.equal(g.map.episode, campaign.next(15))
    console.log(n + ' 人按道路跑走共 ' + g.elapsed.toFixed(1) + ' 秒')
    recordPace(10, g.players.length, g.elapsed)
    assert.ok(g.elapsed > 1200 && g.elapsed < 1800, g.elapsed)
  })
test('跨门和伪造交接被拒绝，合法 F 立即生效，断线重取，重进继承工具包', () => {
  const {
    g,
    team: [a, b],
  } = enter(2, 484)
  const s = g.state
  Object.assign(a, { x: 620, z: 1193.47 })
  assert.equal(use(g, a, 'farm/5/0/0'), undefined)
  assert.ok(use(g, a))
  a.yaw = Math.PI
  assert.equal(s.farm.carrier, a.id)
  assert.equal(use(g, b, 'handoff/' + a.id + '/1'), undefined)
  Object.assign(b, { x: 620, z: 1195 })
  g.tick(1 / 30)
  assert.ok(use(g, b))
  assert.equal(s.farm.carrier, b.id)
  assert.equal(walkable(g.map, 154, 978.05), false)
  assert.equal(walkable(g.map, 1094, 326), false)
  const save = JSON.parse(JSON.stringify(record(g.snapshot())))
  const restored = enter(1, 0, save)
  assert.equal(restored.g.state.farm.carrier, restored.team[0].id)
  assert.equal(restored.g.state.done.length, 1)
  assert.ok(Math.abs(restored.team[0].z - 1193.5) < 1)
  const forged = enter(1, 0, { ...save, done: [1, 5] })
  assert.equal(forged.g.state.done.length, 0)
  g.drop(b.id)
  g.tick(0.21)
  assert.equal(s.farm.carrier, 0)
  a.yaw = 0
  assert.ok(use(g, a))
  assert.equal(s.farm.carrier, a.id)
})

test('地图所画的每条路均可沿中心通过，不被树干、农具、围栏或水面截断', () => {
  const { g } = enter(1, 38)
  for (const r of fieldTracks)
    for (let i = 1; i < r.length; i++) {
      const [a, b] = r[i - 1],
        [c, d] = r[i],
        k = Math.ceil(Math.hypot(c - a, d - b) * 6)
      for (let j = 0; j <= k; j++) {
        const x = a + ((c - a) * j) / k,
          z = b + ((d - b) * j) / k
        assert.ok(walkable(g.map, x, z), '路面被占用 ' + x + ',' + z)
      }
    }
})
test('重复的风泵指令、错误分渠、逆风晾片、错轨均不会跳过步骤', () => {
  const {
    g,
    team: [p],
  } = enter(1, 96)
  const s = g.state,
    f = s.farm
  const at = (id) => {
    const o = fieldSite(id)
    Object.assign(p, { x: o.x, z: o.z + 1.48, yaw: 0 })
    g.tick(0.2)
  }
  at(1)
  use(g, p)
  at(10)
  use(g, p)
  at(2)
  use(g, p)
  at(3)
  const press = focusAction(g.map, p, s).target
  assert.ok(use(g, p, press))
  assert.equal(use(g, p, press), undefined)
  assert.equal(f.vane, 1)
  use(g, p)
  use(g, p)
  assert.equal(s.done.length, 3)
  at(11)
  use(g, p)
  assert.equal(s.done.length, 3)
  at(4)
  use(g, p)
  assert.ok(f.release)
  for (let i = 0; i < 46; i++) g.tick(0.2)
  at(5)
  use(g, p)
  at(6)
  while (windSpeed(g.time) <= 0.48) g.tick(0.2)
  use(g, p)
  assert.equal(f.dry, 0)
  while (windSpeed(g.time) > 0.48) g.tick(0.2)
  use(g, p)
  assert.ok(f.dry)
  for (let i = 0; i < 36; i++) g.tick(0.2)
  at(12)
  use(g, p)
  assert.equal(s.done.length, 6)
  at(7)
  use(g, p)
  assert.equal(s.done.length, 7)
  const fresh = enter(1, 0, JSON.parse(JSON.stringify(record(g.snapshot()))))
  assert.deepEqual(fresh.g.state.done, s.done)
  assert.ok(fresh.g.state.farm.barn && fresh.g.state.farm.shed)
  assert.equal(fresh.g.state.farm.vane, 3)
})
