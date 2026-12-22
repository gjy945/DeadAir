import { recordPace } from './route-pace.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { record } from '../public/districts.js'
import { campaign, walkable } from '../public/levels.js'
import {
  at,
  goals,
  stations,
  dist,
  strain,
  current,
  skyYaw,
  swingTime,
  streamSide,
  surveyAt,
  options,
  legs,
  piers,
} from '../public/garden.js'
import { gardenTick } from '../src/garden.mjs'
const dt = 1 / 30
function enter(count, save) {
  const g = new Game({ level: 27, continuous: true, crossroads: true, solo: count === 1, save })
  if (!save) g.reseed(71842 * count)
  const crew = Array.from({ length: count }, (_, i) => g.add('采水员' + i))
  g.input(crew[0], { type: 'start' })
  for (const p of crew) g.input(p, { type: 'ready', level: 27 })
  return { g, s: g.state, crew, q: g.state.garden }
}
function use(g, p) {
  const focus = focusAction(g.map, p, g.state)
  return focus && request(g, p, { type: 'use', level: 27, target: focus.target })
}
for (const count of [1, 2, 3, 4])
  test(count + ' 人测绘队过光穴、树冠和水之心', () => {
    const { g, s, crew, q } = enter(count)
    let alarm = false
    const log = () =>
      [
        s.done.length,
        g.elapsed,
        ...crew.map((p) =>
          [p.x, p.z, p.baseY, p.lift, p.vy, p.basket, surveyAt(p)?.m, p.chased, p.gait].join('/'),
        ),
      ].join(',')
    for (const a of goals) {
      const target = options(a)[a.n === 2 ? strain(s.nonce) : a.n === 4 ? 2 : 0]
      const start = a.n === 9 ? stations[20] : goals[a.n - 1] || stations[0]
      const waypoints = []
      for (let i = start.i; i < a.i; i++)
        for (let j = 2; j < legs[i].length; j += 2) waypoints.push(legs[i][j])
      waypoints.push(target)
      for (const [k, b] of waypoints.entries()) {
        let i = 0
        for (; i < 3000; i++) {
          let arrived = true
          for (const p of crew) {
            const flight = !!p.basket
            const final = k === waypoints.length - 1
            const near = !flight && Math.hypot(p.x - b.x, p.z - b.z) < (final ? 0.26 : 0.53)
            if (!near || p.lift || p.vy) arrived = false
            if (p.chased && !p.capacitor) {
              alarm = true
              g.input(p, { type: 'pulse', level: 27 })
            }
            const side = flight ? streamSide(1 - p.basket / swingTime) : 0
            if (count === 4 && !flight && !near && dist(p, a) > 6 && !p.vy && !p.lift)
              g.input(p, { type: 'jump', level: 27 })
            g.input(p, {
              type: 'keys',
              level: 27,
              yaw: near && a.n === 7 ? skyYaw : Math.atan2(p.x - b.x, p.z - b.z),
              pitch: a.n === 7 ? 0.49 : 0,
              fwd: +(!near && !flight),
              run: true,
              side,
              low: a.n === 3 && near,
            })
          }
          g.tick(dt)
          if (g.deaths) assert.fail('遇难 ' + log())
          if (arrived) break
        }
        if (i === 3000) assert.fail('卡住 ' + JSON.stringify(b) + ' ' + log())
      }
      if (a.n === 5) for (let j = 0; j < 171; j++) g.tick(dt)
      if (a.n === 12) for (let j = 0; j < 300 && Math.abs(current(q) - 0.5) > 0.13; j++) g.tick(dt)
      if (a.n === 9) assert.ok(q.water >= 90)
      if (a.n === 1 || a.n === 10) g.input(crew[0], { type: 'pulse', level: 27 })
      else
        for (const p of [8, 14].includes(a.n) ? crew : [crew[a.n % count]])
          assert.ok(use(g, p), '交互 ' + log())
      if (a.n !== 14) assert.equal(s.done.length, a.n + 1, log())
    }
    console.log(count, '人，秒', g.elapsed, alarm)
    assert.ok(alarm)
    assert.equal(g.map.episode, campaign.next(27))
    recordPace(23, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

test('连续路线从岩洞进入花园。全部十五处存档恢复，跳号、越界和无效种子进度丢弃', () => {
  assert.equal(campaign.next(26), 27)
  const save = record(enter(1).g.snapshot())
  for (let i = 0; i <= 14; i++) {
    const done = Array.from({ length: i }, (_, j) => j + 1)
    const { s, q, crew, g } = enter(4, { ...save, done, garden: { time: 357, water: 71, dew: 74 } })
    assert.deepEqual(s.done, done)
    assert.equal(s.open, i === 14)
    assert.equal(q.time, 357)
    if (i === 9) assert.equal(q.water, 71)
    for (const p of crew) {
      assert.ok(walkable(g.map, p.x, p.z, 0.24, false, p.baseY))
      assert.ok(dist(p, i === 0 ? stations[0] : i === 9 ? stations[20] : goals[i - 1]) < 2)
    }
  }
  for (const done of [[1, 3], Array.from({ length: 15 }, (_, i) => i + 1), [false]])
    assert.deepEqual(enter(1, { ...save, done }).s.done, [])
  assert.deepEqual(enter(1, { ...save, nonce: -1, done: [1] }).s.done, [])
})
test('根桥交叉处两层脚下标高和跳跃独立，隔层听声衰减', () => {
  const {
    g,
    crew: [p],
  } = enter(1)
  for (const i of [7, 15, 25, 27]) {
    const a = legs[i].find((a) => g.map.space.layers(a.x, a.z).length === 2)
    assert.ok(a)
    const [upper, lower] = g.map.space.layers(a.x, a.z)
    assert.ok(upper - lower > 12)
    const b = { ...a, baseY: upper },
      c = { ...a, baseY: lower }
    assert.ok(g.map.space.acoustics(b, c) > 2 * dist(b, c))
    for (const q of [b, c]) {
      Object.assign(p, { x: q.x, z: q.z, baseY: q.baseY, vy: 0, lift: 0 })
      g.input(p, { type: 'jump', level: 27 })
      assert.ok(p.vy > 0 && p.vy <= 4.51)
      for (let j = 0; j < 24; j++) g.tick(dt)
      assert.ok(Math.abs(p.baseY - q.baseY) < 0.2)
      assert.equal(p.lift, 0)
    }
  }
})
test('壶口颜色随种子改变。取错菌和石片不给进度，站姿触发哨兵，蹲下可拆磁头', () => {
  for (let k = 0; k < 3; k++) {
    const {
      g,
      s,
      q,
      crew: [p],
    } = enter(1)
    s.nonce = k * 8
    s.done = [1, 2]
    const act = (o) => {
      g.time += 1
      Object.assign(p, { x: o.x, z: o.z, baseY: o.baseY })
      assert.ok(use(g, p))
    }
    act(options(goals[2])[(k + 1) % 3])
    assert.equal(s.done.length, 2)
    act(options(goals[2])[k])
    assert.equal(s.done.length, 3)
    act(goals[3])
    assert.ok(q.scream > q.time)
    p.low = true
    act(goals[3])
    assert.equal(q.scream, 0)
    act(options(goals[4])[0])
    assert.equal(s.done.length, 4)
    act(options(goals[4])[2])
    assert.equal(s.done.length, 5)
    act(goals[5])
    assert.equal(s.done.length, 5)
    for (let i = 0; i < 165; i++) gardenTick(g, dt)
    act(goals[5])
    assert.equal(s.done.length, 6)
  }
})
test('猎犬看不到背后静止的灯光，听到疾跑追踪四秒，闪照三次才退走', () => {
  const {
      g,
      q,
      crew: [p],
    } = enter(1),
    d = q.hound
  const set = (m, light) => {
    const a = at(m)
    Object.assign(p, { x: a.x, z: a.z, baseY: a.baseY, light, yaw: Math.atan2(a.x - d.x, a.z - d.z) })
  }
  set(d.m + 15, true)
  d.yaw = p.yaw + Math.PI
  gardenTick(g, dt)
  assert.equal(d.mode, 'patrol')
  p.gait = 3
  p.light = false
  gardenTick(g, dt)
  assert.equal(d.mode, 'hunt')
  const last = d.last
  p.gait = 0
  set(d.m + 44, false)
  for (let i = 0; i < 95; i++) gardenTick(g, dt)
  assert.equal(d.mode, 'hunt')
  assert.equal(d.last, last)
  for (let i = 0; i < 34; i++) gardenTick(g, dt)
  assert.equal(d.mode, 'patrol')
  for (let i = 0; i < 3; i++) {
    set(d.m + 13, true)
    d.yaw = p.yaw
    gardenTick(g, dt)
    if (i < 2) assert.equal(d.mode, 'hunt')
    p.light = false
    gardenTick(g, dt)
  }
  assert.equal(d.mode, 'flee')
})
test('采水篮按 F 当帧启动，转头不取消，队友可以稍后单独出发。漏接水可在风倒木补水', () => {
  const {
    g,
    s,
    crew: [p, b],
  } = enter(2)
  s.done = [1, 2, 3, 4, 5, 6, 7, 8]
  for (const a of [p, b]) Object.assign(a, { x: goals[8].x, z: goals[8].z, baseY: goals[8].baseY })
  assert.ok(use(g, p))
  assert.equal(p.basket, swingTime)
  assert.ok(!use(g, p))
  assert.equal(s.done.length, 9)
  g.input(p, { type: 'keys', level: 27, yaw: Math.PI, fwd: 0, side: 0 })
  for (let i = 0; i < 60; i++) g.tick(dt)
  assert.ok(p.basket < swingTime && !b.basket)
  assert.ok(use(g, b))
  for (let i = 0; i < 1700; i++) g.tick(dt)
  for (const a of [p, b]) assert.ok(!a.basket && dist(a, stations[20]) < 0.05)
  Object.assign(p, { x: goals[9].x, z: goals[9].z, baseY: goals[9].baseY })
  assert.ok(use(g, p))
  assert.equal(s.done.length, 9)
  for (let j = 0; j < 245; j++) g.tick(dt)
  assert.ok(use(g, p))
  assert.equal(s.done.length, 10)
})
test('单人坠落回档，联机先观战，团灭才重新回到根桥', () => {
  for (const n of [1, 2]) {
    const { g, crew } = enter(n)
    const a = goals[0]
    Object.assign(crew[0], { x: a.x, z: a.z, baseY: a.baseY })
    assert.ok(use(g, crew[0]))
    for (const [i, p] of crew.entries()) {
      Object.assign(p, { x: 40, z: 40, immune: 0, vy: -17, lift: 25, baseY: -76 })
      for (let j = 0; j < 310; j++) g.tick(dt)
      assert.equal(g.deaths, i + 1)
      if (i === 0 && n === 2) assert.ok(p.out && p.spectator && !crew[1].out)
    }
    for (const p of crew) assert.ok(!p.out && !p.down && dist(p, a) < 2)
  }
})
test('花园模型完整，署名、内嵌许可与发布摘要一致', () => {
  const dir = new URL('../public/garden/', import.meta.url)
  const db = JSON.parse(readFileSync(new URL('sources.json', dir)))
  const credits = readFileSync(new URL('../CREDITS.md', import.meta.url), 'utf8')
  assert.deepEqual(
    Object.keys(db).sort(),
    readdirSync(dir)
      .filter((k) => k.endsWith('.glb'))
      .sort(),
  )
  assert.equal(Object.keys(db).length, 16)
  for (const [k, d] of Object.entries(db)) {
    const file = readFileSync(new URL(k, dir))
    assert.equal(file.readUInt32LE(8), file.length)
    assert.equal(createHash('sha256').update(file).digest('hex'), d.sha256)
    if (d.license === 'CC BY 4.0') {
      const info = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))).asset.extras
      assert.equal(info.author, d.author)
      assert.equal(info.source, d.source)
      assert.match(info.license, /CC-BY-4.0 /)
      assert.ok(credits.includes(d.source))
    } else {
      assert.equal(d.license, 'CC0-1.0')
      assert.match(d.source, /^https:\/\/tevy.dev\/models\//)
    }
  }
})
test('试图隔空操作和重复取壶均被拒绝，后加入的玩家在已解锁的对岸集合', () => {
  const {
    g,
    s,
    crew: [p],
  } = enter(2)
  const action = { type: 'use', target: 'garden/0', level: 27 }
  assert.ok(!request(g, p, action))
  const a = goals[0]
  Object.assign(p, { x: a.x, z: a.z + 1.7, yaw: 0 })
  assert.ok(request(g, p, action))
  g.input(p, { type: 'keys', level: 27, yaw: Math.PI, fwd: 1 })
  assert.equal(p.gesture.kind, 'use')
  assert.deepEqual(s.done, [1])
  assert.ok(!request(g, p, action))
  s.done = [1, 2, 3, 4, 5, 6, 7, 8, 9]
  const late = g.add('采水员三号')
  g.input(late, { type: 'ready', level: 27 })
  assert.ok(dist(late, stations[20]) < 2 && !late.basket)
  assert.equal(g.map.collision(a.x + 5, a.z - 1, a.baseY), true)
})
test('压力太高时闸板弹回，日晷要对准固定恒星，逆向引路不走向悬崖', () => {
  const {
    g,
    s,
    q,
    crew: [p],
  } = enter(1)
  s.done = [1, 2, 3, 4, 5, 6, 7]
  const moveTo = (a) => Object.assign(p, { x: a.x, z: a.z, baseY: a.baseY })
  moveTo(goals[7])
  p.yaw = 0
  p.pitch = 0.44
  assert.ok(use(g, p))
  assert.equal(s.done.length, 7)
  p.yaw = skyYaw
  g.time += 0.25
  assert.ok(use(g, p))
  assert.equal(s.done.length, 8)
  s.done.push(9, 10, 11, 12)
  moveTo(at(goals[12].m + 52))
  g.input(p, { type: 'pulse', level: 27 })
  assert.equal(q.trail.dir, -1)
  moveTo(goals[12])
  q.time = Math.PI / 1.36
  assert.ok(use(g, p))
  assert.equal(s.done.length, 12)
  q.time = Math.PI / 0.68
  g.time += 0.25
  assert.ok(use(g, p))
  assert.equal(s.done.length, 13)
})
test('接露拱门及两岸立柱挡人，来路和登篮中心留空', () => {
  const { g } = enter(1)
  for (const { a, dx, dz } of piers) {
    assert.ok(g.map.collision(a.x + dx, a.z + dz, a.baseY))
    for (let m = -15; m <= 15; m += 0.25) {
      const p = at(a.m + m)
      assert.ok(!g.map.collision(p.x, p.z, p.baseY))
    }
  }
})
