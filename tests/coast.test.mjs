import { recordPace } from './route-pace.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { record } from '../public/districts.js'
import { campaign, walkable } from '../public/levels.js'
import {
  sites,
  villas,
  legs,
  place,
  dist,
  pillar,
  channel,
  pattern,
  winding,
  tide,
  bearing,
  beaconOn,
  sail,
  skyPoint,
  strength,
  vessel,
} from '../public/coast.js'
const dt = 1 / 30
function enter(count, save) {
  const g = new Game({ level: 23, continuous: true, crossroads: true, solo: count === 1, save })
  if (!save) g.reseed(3829461 * count)
  const team = Array.from({ length: count }, (_, i) => g.add('队员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 23 })
  return { g, team, m: g.map, s: g.state, q: g.state.coast }
}
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { level: 23, type: 'use', target })
const look = (p, o) => Math.atan2(p.x - o.x, p.z - o.z)
for (let count = 1; count <= 4; count++)
  test(count + ' 人沿潮线和林带完整跑图，实际按键定位和转交海图', () => {
    const { g, m, team, s, q } = enter(count),
      seed = s.nonce
    let p = team[0]
    function tick() {
      g.tick(dt)
      assert.equal(g.deaths, 0)
    }
    function step(to, go = false, low = false) {
      for (const a of team)
        g.input(a, {
          type: 'keys',
          level: 23,
          yaw: look(a, to),
          pitch: 0,
          run: true,
          fwd: +(go && dist(a, to) > 0.135),
          low,
        })
      tick()
    }
    function walk(o) {
      for (let j = 0; j < 4200; j++) {
        if (team.every((a) => dist(a, o) < 0.17)) return
        step(o, true)
      }
      assert.fail('碰撞 ' + [s.done.length, o.x, o.z, p.x, p.z, p.baseY])
    }
    function press(o, aim = o, low = false) {
      for (let j = 0; j < 6; j++) step(aim, false, low)
      assert.equal(focusAction(m, p, s)?.o?.id, o.id, '目标 ' + [o.label, p.x, p.z, s.done.length])
      assert.ok(use(g, p))
    }
    for (let n = 0; n <= 12; n++) {
      const a = sites[n]
      p = team[n % count]
      if (n) for (const b of legs[n].slice(1)) walk(b)
      const find = (k) => m.items.find((o) => o.action === 'work' && o.n === n && o.k === k)
      if (villas.includes(a)) {
        const door = m.doors.find((o) => o.n === n)
        walk({ x: a.x, z: a.z - 7.45 })
        press(door)
        walk(a)
      }
      const work = (k) => {
        const o = find(k)
        walk({ x: o.x, z: o.z - 1.4 })
        press(o)
      }
      if (n === 0) {
        walk({ x: a.x, z: a.z + 1.5 })
        press(find(0))
      }
      if (n === 1) press(find(0), pillar[0])
      if (n === 2) work(channel(seed))
      if (n === 3) {
        while (tide(q.time + 0.2) >= -0.055) step(a)
        press(find(0))
      }
      if (n === 4) press(find(0), a, true)
      if (n === 5) {
        while (!beaconOn(q.time + 0.2, seed)) step(a)
        press(find(0), sail)
      }
      if (n === 6) for (const k of pattern(seed)) work(k)
      if (n === 7) work(bearing(seed))
      if (n === 8) {
        for (let j = 0; j < 8 && strength(q, seed) !== 5; j++) work(0)
        work(1)
      }
      if (n === 9) for (const k of winding(seed)) work(k)
      if (n === 10) work(vessel(seed))
      if (n === 11) press(find(0), skyPoint(bearing(seed)))
      if (n === 12) {
        const o = find(0)
        for (const a of team) {
          p = a
          press(o)
        }
        break
      }
      assert.equal(s.done.length, n + 1, '未完成 ' + n)
      if (villas.includes(a)) {
        walk(a)
        walk(legs[n + 1][0])
      }
    }
    console.log(count + ' 人 ' + g.elapsed.toFixed(1) + ' 秒')
    assert.equal(g.map.episode, campaign.next(23))
    recordPace(48, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
test('照片材质、环境光和模型与授权清单逐一匹配，海龟保留骨骼和原始动作', () => {
  const root = new URL('../public/coast/', import.meta.url)
  const sources = JSON.parse(readFileSync(new URL('sources.json', root)))
  assert.equal(Object.keys(sources).length, 61)
  for (const [name, entry] of Object.entries(sources)) {
    const file = readFileSync(new URL(name, root))
    assert.equal(createHash('sha256').update(file).digest('hex'), entry.sha256, name)
    assert.equal(entry.license, 'CC0-1.0')
    assert.match(entry.source, /^https:\/\/(mint.gg|tevy.dev|polyhaven.com)\//)
    if (!name.endsWith('.glb')) continue
    assert.equal(file.toString('ascii', 0, 4), 'glTF')
    assert.equal(file.readUInt32LE(8), file.length)
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)))
    assert.ok(gltf.meshes.length)
    if (name === 'sea-turtle.glb') {
      assert.ok(gltf.skins[0].joints.length > 4)
      for (const clip of ['swim', 'glide']) assert.ok(gltf.animations.some((a) => a.name === clip))
    }
  }
})
test('三栋房屋按下就开门，转身离开后仍可通行，远程请求及迟到的重复输入无效', () => {
  for (const i of [2, 6, 10]) {
    const {
        g,
        s,
        m,
        q,
        team: [a, b],
      } = enter(2),
      door = m.doors.find((d) => d.n === i)
    Object.assign(a, place(door.x, door.z - 1.44), { yaw: Math.PI })
    const target = focusAction(m, a, s).target
    assert.ok(!walkable(m, door.x, door.z, 0.24, false, door.baseY))
    assert.equal(use(g, b, target), undefined)
    assert.ok(use(g, a, target))
    Object.assign(a, place(door.x, door.z - 5), { yaw: 0 })
    Object.assign(b, place(door.x, door.z - 1.44), { yaw: Math.PI })
    assert.equal(use(g, b, target), undefined)
    assert.equal(q.doors, 1 << i)
    assert.ok(walkable(m, door.x, door.z, 0.24, false, door.baseY))
  }
})
test('海图无法隔空交接，退潮时能拿磁带，持图人离开后队友可接续', () => {
  const {
    g,
    s,
    q,
    team: [a, b],
  } = enter(2)
  const site = sites[3]
  s.done = [1, 2, 3]
  q.carrier = a.id
  Object.assign(b, place(site.x, site.z + 1.2), { yaw: 0 })
  q.time = 6
  assert.ok(tide(q.time) < -0.055)
  use(g, b)
  assert.equal(q.carrier, a.id)
  assert.equal(s.done.length, 3)
  g.drop(a.id)
  for (let i = 0; i < 10; i++) g.tick(dt)
  q.time = 1
  use(g, b)
  assert.equal(s.done.length, 3)
  assert.equal(q.carrier, b.id)
  for (let i = 0; i < 10; i++) g.tick(dt)
  q.time = 6
  use(g, b)
  assert.equal(s.done.length, 4)
})
test('连续模式从百窗庭到海岸，所有断点可落地，半段回电与绕带进度可恢复', () => {
  const { g } = enter(1)
  assert.equal(campaign.next(22), 23)
  const save = record(g.snapshot())
  for (let i = 0; i <= 12; i++) {
    const done = Array.from({ length: i }, (_, j) => j + 1)
    const {
      q,
      m,
      s,
      team: [p],
    } = enter(1, { ...save, done, coast: { time: 724, doors: 0xffff, angle: 4, reply: [1, 0], reel: [0] } })
    assert.deepEqual(s.done, done)
    assert.equal(q.time, 724)
    assert.equal(s.open, i === 12)
    assert.equal(q.doors, 1092)
    assert.ok(walkable(m, p.x, p.z, 0.24, false, p.baseY), '断点 ' + i)
    assert.deepEqual(q.reply, i === 6 ? [1, 0] : [])
    assert.deepEqual(q.reel, i === 9 ? [0] : [])
  }
  assert.deepEqual(enter(1, { ...save, done: [1, 3] }).s.done, [])
})
