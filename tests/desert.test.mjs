import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import {
  climate,
  sites,
  ground,
  shelters,
  beacon,
  signs,
  shadowIndex,
  refuge,
  range,
} from '../public/desert.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 19, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('队员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 19 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 19, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 19, target })

test('阿拉伯沙漠模型和四套 2K 地表材质带有可查验的离线来源', () => {
  const dir = new URL('../public/desert/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 52)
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
const warp = (p, x, z, yaw = 0) => Object.assign(p, { x, z, yaw, baseY: ground(x, z), immune: 0 })
test('昼夜极温与绿洲庇护，沙暴之外没有沙灵', () => {
  const {
    g,
    team: [p],
  } = enter(1, 234)
  assert.equal(climate(8).temperature, 35)
  assert.equal(climate(105).temperature, 70)
  assert.equal(climate(315).temperature, -30)
  g.state.done = [1]
  warp(p, 329, 748)
  const d = g.state.desert
  d.time = 285
  p.exposure = 0.51
  g.tick(dt)
  assert.ok(p.exposure < 0.51)
  d.time = 64
  g.tick(dt)
  assert.equal(d.spirits.length, 0)
  warp(p, 501, 1100)
  d.time = 140
  p.exposure = 0.99999
  g.tick(dt)
  assert.ok(p.down)
})
test('沙灵背面不索敌，丢失视线暂时记忆，泼水不能重复结算', () => {
  const {
      g,
      team: [p],
    } = enter(1, 85),
    s = g.state,
    d = s.desert
  d.time = 108
  d.water = 3
  s.done = [1]
  g.tick(dt)
  const a = d.spirits[0]
  warp(p, a.x, a.z + 6)
  a.yaw = 0
  g.tick(dt)
  assert.ok(!p.chased)
  a.yaw = Math.PI
  g.tick(dt)
  assert.ok(p.chased)
  a.yaw = 0
  g.tick(dt)
  assert.equal(a.mode, 'hunt')
  assert.ok(a.memory > 3)
  const k = focusAction(g.map, p, s)?.target
  assert.match(k, /sand/)
  assert.ok(use(g, p, k))
  assert.equal(d.water, 2)
  assert.ok(!use(g, p, k))
  assert.equal(d.water, 2)
})
test('量水时的读档、持图距离、掉线转交与旧请求拒绝', () => {
  const {
      g,
      team: [a, b],
    } = enter(2, 90),
    s = g.state
  s.done = [1, 2]
  s.desert.carrier = a.id
  warp(b, 357.2, 751.6)
  assert.ok(use(g, b))
  assert.equal(s.desert.big, 0)
  g.drop(a.id)
  for (let i = 0; i < 6; i++) g.tick(dt)
  assert.equal(s.desert.carrier, b.id)
  const key = focusAction(g.map, b, s).target
  assert.ok(use(g, b))
  assert.ok(!use(g, b, key))
  assert.equal(s.desert.big, 5)
  const save = record(g.snapshot()),
    back = enter(1, 0, save)
  assert.equal(back.g.state.desert.big, 5)
  assert.equal(back.g.state.done.length, 2)
  assert.equal(enter(1, 0, { ...save, done: [1, 4] }).g.state.done.length, 0)
})
test('各处落脚点能续玩，北殿拉绳前石门拦住视野和通行', () => {
  const { g } = enter(1, 42)
  const save = record(g.snapshot())
  const at = (z) => ({ x: 400, z, baseY: ground(400, z) })
  for (let i = 0; i <= 8; i++) {
    const {
      g: back,
      team: [p],
    } = enter(1, 0, { ...save, done: Array.from({ length: i }, (_, k) => k + 1) })
    const m = back.map
    assert.equal(back.state.done.length, i)
    assert.ok(walkable(m, p.x, p.z, 0.24, false, p.baseY))
    assert.equal(m.line(at(116), at(124)), i === 8)
    assert.equal(walkable(m, 400, 120, 0.24, false, ground(400, 120)), i === 8)
  }
})
test('只同步队员附近的沙灵，房主保留完整风暴状态', () => {
  const {
    g,
    team: [a, b],
  } = enter(2, 45)
  g.state.desert.time = 108
  g.tick(dt)
  const all = g.state.desert.spirits
  warp(a, all[0].x, all[0].z)
  warp(b, all.at(-1).x, all.at(-1).z)
  const near = g.snapshot().s.desert.spirits
  assert.ok(near.length < all.length)
  for (const spirit of [all[0], all.at(-1)]) assert.ok(near.includes(spirit))
  assert.equal(g.state.desert.spirits.length, shelters.length)
})
for (const n of [1, 2, 3, 4])
  test(n + '人按图穿越沙丘、量水、取印和观星', () => {
    const { g, team } = enter(n, 3177 * n + 9),
      s = g.state,
      d = s.desert,
      p = team[0]
    function stand(t) {
      for (let i = 0; i < t; i++) {
        for (const q of team) keys(g, q, q.x, q.z - 1, 0)
        g.tick(dt)
      }
    }
    function walk(x, z) {
      for (let i = 0; i < 16000; i++) {
        let reached = true
        for (const q of team) {
          if (q.chased && d.water) {
            const a = d.spirits.find((a) => a.live && range(a, q) < 8 && g.map.line(a, q))
            if (a) {
              keys(g, q, a.x, a.z, 0)
              if (focusAction(g.map, q, s)?.o?.n === 11) use(g, q)
            }
          }
          const r = Math.hypot(x - q.x, z - q.z)
          keys(g, q, x, z, +(r > 0.19))
          if (r > 0.19) reached = false
        }
        g.tick(dt)
        if (g.deaths)
          assert.fail(
            '遇难 ' +
              [
                p.x,
                p.z,
                d.time,
                p.exposure,
                s.done.length,
                d.water,
                ...team.map((q) => [q.x, q.z, q.exposure, q.chased, q.out]),
              ],
          )
        if (reached) return
      }
      assert.fail('阻挡 ' + [x, z, p.x, p.z, p.baseY, s.done.length])
    }
    function press(num, i = 0, aim) {
      const o = g.map.items.find((o) => o.n === num && o.index === i)
      if (!aim) walk(o.x, o.z + 1.69)
      stand(6)
      keys(g, p, aim?.x ?? o.x, aim?.z ?? o.z, 0)
      const choice = focusAction(g.map, p, s)
      assert.equal(choice?.o.n, num, JSON.stringify([p.x, p.z, choice, num, s.done.length]))
      assert.ok(use(g, p))
    }
    const route = (...points) => points.forEach((a) => walk(...a))
    press(1)
    route([920, 1773], [268, 1505], [268, 1491.7])
    press(2, 0, beacon(sites[1], 1))
    assert.equal(s.done.length, 2)
    route([270.25, 1491.7], [270.25, 1469], [360, 754])
    for (const i of [0, 1, 2, 1, 0, 1]) press(3, i)
    assert.equal(s.done.length, 3)
    route([990, 1093], [1010, 1093])
    press(4, shadowIndex(s.nonce))
    route([1010, 1105], [1520, 1525], [1520, 1514])
    for (const i of signs(s.nonce)) press(5, i)
    if (d.water < 3) {
      route([1514, 1513], [1514, 1509])
      keys(g, p, 1515, 1507, 0)
      assert.equal(focusAction(g.map, p, s)?.o?.n, 10)
      assert.ok(use(g, p))
      assert.equal(d.water, 3)
      route([1514, 1513])
    }
    route([1526, 1513], [1526, 1495], [1670, 703], [1670, 701.69])
    while (climate(d.time + 6 * dt).gust < 0.82) stand(1)
    press(6)
    assert.equal(s.done.length, 6)
    route([1668.55, 701.69], [1668.55, 687], [1240, 224], [1240, 221.69])
    for (const i of signs(s.nonce)) press(7, 0, beacon(sites[6], i))
    assert.equal(s.done.length, 7)
    route([1240, 235], [1081, 237], [923, 246], [765, 254], [606, 263], [463, 273], [447, 279], [447, 268])
    press(8)
    route([443, 266], [443, 248], [400, 122])
    for (const q of team) {
      keys(g, q, 400, 120, 0)
      assert.ok(use(g, q))
    }
    console.log(n + ' 人 ' + g.elapsed.toFixed(1) + ' 秒')
    assert.equal(g.map.episode, campaign.next(19))
    recordPace(46, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })
