import { recordPace } from './route-pace.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { record } from '../public/districts.js'
import { campaign } from '../public/levels.js'
import { channel, stations, spot, gap, goalIndex } from '../public/deep.js'
const dt = 1 / 30
function enter(count, save) {
  const g = new Game({ level: 25, continuous: true, crossroads: true, solo: count === 1, save })
  if (!save) g.reseed(741003 * count)
  const crew = Array.from({ length: count }, (_, i) => g.add('潜水员' + i))
  g.input(crew[0], { type: 'start' })
  for (const p of crew) g.input(p, { type: 'ready', level: 25 })
  return { g, crew, s: g.state, q: g.state.deep }
}
function use(g, p) {
  const focus = focusAction(g.map, p, g.state)
  return focus && request(g, p, { type: 'use', level: 25, target: focus.target })
}
for (let count = 1; count <= 4; count++)
  test(count + ' 人沿测深绳划船、潜泳并从海底山离开', () => {
    const { g, s, crew, q } = enter(count)
    const log = () =>
      [
        s.done.length,
        g.elapsed,
        ...crew.map((p) => [p.x, p.z, p.baseY, p.gait, p.descent, p.skiff, p.scooter, p.air].join('/')),
      ].join(',')
    const seen = new Set()
    for (let n = 0; n < stations.length; n++) {
      const a = g.map.items.find(
        (o) => o.n === n && (n === 4 ? o.k === channel(s.nonce) : n === 12 ? o.k === 2 : true),
      )
      const target = n === 0 ? { ...a, z: a.z + 1.38 } : n === 1 ? { ...a, z: a.z + 0.79 } : a
      for (const waypoint of n === 4 ? [spot(-640, 126), target] : [target]) {
        for (let j = 0; j < 12000; j++) {
          const danger = [q.tiny, q.beast].find((b) => b.mode === 'hunt')
          if (danger) seen.add(danger === q.tiny ? 'tiny' : 'beast')
          if (danger && !crew[0].capacitor && gap(danger, crew[0]) < 77)
            g.input(crew[0], { type: 'pulse', level: 25 })
          for (const p of crew) {
            const yaw = Math.atan2(p.x - waypoint.x, p.z - waypoint.z)
            const flat = Math.hypot(p.x - waypoint.x, p.z - waypoint.z),
              dy = waypoint.baseY - p.baseY
            const near = gap(p, waypoint) < 0.34
            const stop = danger?.mode === 'hunt' && gap(danger, p) < 35
            const vertical = flat < 0.4 && Math.abs(dy) > 0.25
            g.input(p, {
              type: 'keys',
              level: 25,
              yaw,
              pitch: vertical ? 0 : Math.atan2(dy, flat),
              fwd: +(!near && !stop && !vertical),
              run: true,
              low: vertical && dy < 0 && !near && !stop,
              rise: vertical && dy > 0 && !near && !stop,
            })
          }
          g.tick(dt)
          if (g.deaths) assert.fail('死亡 ' + log())
          if (crew.every((p) => !p.descent && gap(p, waypoint) < 0.35 && !p.gait)) break
          if (j === 11999) assert.fail('卡住 ' + log())
        }
      }
      const all = [1, 2, 5, 15].includes(n)
      for (const a of all ? crew : [crew[n % count]]) assert.ok(use(g, a), '按键 ' + log())
      if (n === 13) {
        assert.equal(s.done.length, 13)
        for (let i = 0; i < 164; i++) g.tick(dt)
        assert.ok(use(g, crew[0]))
      }
      if (n < 15) assert.equal(s.done.length, n + 1, '进度 ' + log())
    }
    console.log(count, '人', g.elapsed, seen)
    assert.equal(g.map.episode, campaign.next(25))
    assert.equal(seen.size, 2)
    recordPace(7, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

import { deepTick, deepPulse } from '../src/deep.mjs'
import { rips, swim, shoals } from '../public/deep.js'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

test('灯塔进入沉没，全部进度重载都能接着走，丢弃乱序存档', () => {
  const { g } = enter(1)
  assert.equal(campaign.next(24), 25)
  const save = record(g.snapshot())
  assert.equal(save.level, 25)
  for (let i = 0; i <= 15; i++) {
    const done = Array.from({ length: i }, (_, j) => j + 1)
    const { s, crew, q, g: next } = enter(4, { ...save, done, deep: { time: 651 } })
    assert.deepEqual(s.done, done)
    assert.equal(s.open, i === 15)
    assert.equal(q.time, 651)
    for (const p of crew) {
      assert.equal(goalIndex(p, s), i)
      assert.equal(p.air, 1800)
      assert.equal(next.map.collision(p.x, p.z, p.baseY), false)
    }
  }
  assert.deepEqual(enter(1, { ...save, done: [1, 2, 4] }).s.done, [])
})
test('晚到的队员可以独立下海、登船、换装，按下即生效且不能重放', () => {
  const {
    g,
    s,
    crew: [a, b],
  } = enter(2)
  s.done = [1, 2, 3, 4, 5, 6, 7]
  const press = (p, n) => request(g, p, { type: 'use', target: 'deep/' + n, level: 25 })
  assert.equal(press(b, 5), undefined)
  Object.assign(b, { ...spot(0, 1.5, -stations[1].baseY), yaw: 0 })
  assert.ok(press(b, 1))
  assert.equal(b.descent, 1.7)
  b.yaw = Math.PI
  assert.equal(press(b, 1), undefined)
  for (let j = 0; j < 60; j++) g.tick(dt)
  assert.equal(b.baseY, 0)
  b.yaw = 0
  assert.ok(press(b, 2))
  assert.equal(b.skiff, true)
  assert.equal(a.skiff, false)
  Object.assign(b, spot(-150, 1))
  assert.ok(press(b, 5))
  assert.equal(b.scooter, true)
  assert.equal(b.skiff, false)
  assert.equal(s.done.length, 7)
  assert.equal(goalIndex(b, s), 7)
})
test('错拉浮筒会沾焦油，离开后恢复，压力和缺氧会分别致命', () => {
  const {
    g,
    s,
    q,
    crew: [p, b],
  } = enter(2)
  s.done = [1, 2, 3, 4]
  const buoy = g.map.items.find((o) => o.n === 4 && o.k !== channel(s.nonce))
  Object.assign(p, { x: buoy.x, z: buoy.z + 1.22, baseY: 0, skiff: true, yaw: 0, immune: 0 })
  assert.ok(use(g, p))
  assert.equal(s.done.length, 4)
  assert.ok(p.tar && q.oil)
  p.x += 12
  for (let i = 0; i < 392; i++) deepTick(g, dt)
  assert.equal(q.oil, null)
  assert.equal(p.tar, 0)
  Object.assign(p, { baseY: -7002, skiff: false, crush: 35.99 })
  Object.assign(b, { baseY: -800, immune: 0, air: 0.01 })
  deepTick(g, dt)
  assert.ok(p.out && b.out && p.spectator && b.spectator)
  assert.equal(g.deaths, 2)
  assert.equal(s.remains.length, 2)
})
test('暗流推偏航线，关闭推进器可停在气泡里换气，船只不能穿过暗礁', () => {
  const {
    g,
    crew: [p],
  } = enter(1)
  const rip = rips[0]
  Object.assign(p, { ...spot(rip.x - 920, rip.z - 920, -rip.baseY), scooter: true })
  swim(g.map, p, { low: true }, dt)
  assert.ok(p.x > rip.x + 0.1)
  const a = rips.find((o) => o.kind === 'air')
  Object.assign(p, { x: a.x, z: a.z, baseY: a.baseY, air: 50 })
  swim(g.map, p, {}, dt)
  deepTick(g, dt)
  assert.equal(gap(p, a), 0)
  assert.ok(p.air > 50)
  for (const o of shoals) assert.ok(g.map.collision(o.x, o.z, 0))
})
test('听觉、停机搜索、共用鸣笛和巨影畏光分别起效，位置连续', () => {
  const {
    g,
    q,
    crew: [p, b],
  } = enter(2)
  const a = q.tiny
  Object.assign(p, { x: a.x - 61, z: a.z, baseY: a.baseY, immune: 0, gait: 2, scooter: true })
  deepTick(g, dt)
  assert.equal(a.mode, 'patrol')
  p.gait = 3
  deepTick(g, dt)
  assert.equal(a.mode, 'hunt')
  assert.equal(a.target, p.id)
  p.gait = 0
  for (let i = 0; i < 130; i++) {
    const before = { ...a }
    deepTick(g, dt)
    assert.ok(gap(a, before) <= 8.62 * dt + 0.0001)
    if (i === 40) assert.equal(a.mode, 'search')
  }
  assert.equal(a.mode, 'flee')
  a.mode = 'patrol'
  deepPulse(g, p)
  assert.equal(a.mode, 'flee')
  assert.equal(p.capacitor, b.capacitor)
  const e = q.beast
  Object.assign(p, { baseY: e.baseY, x: e.x, z: e.z + 24, light: false, yaw: 0, pitch: 0 })
  deepTick(g, dt)
  assert.equal(e.mode, 'patrol')
  p.gait = 2
  deepTick(g, dt)
  assert.equal(e.mode, 'hunt')
  const since = e.since
  p.gait = 0
  deepTick(g, dt)
  p.gait = 2
  deepTick(g, dt)
  assert.equal(e.since, since)
  deepPulse(g, p)
  assert.equal(e.mode, 'hunt')
  p.light = true
  deepTick(g, dt)
  assert.equal(e.mode, 'flee')
})
test('深海模型完整，署名、内嵌许可与发布摘要一致', () => {
  const dir = new URL('../public/deep/', import.meta.url)
  const db = JSON.parse(readFileSync(new URL('sources.json', dir)))
  const credits = readFileSync(new URL('../CREDITS.md', import.meta.url), 'utf8')
  assert.deepEqual(
    Object.keys(db).sort(),
    readdirSync(dir)
      .filter((k) => k.endsWith('.glb'))
      .sort(),
  )
  assert.equal(Object.keys(db).length, 10)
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
test('队友不能重放开阀，过压可重试，另一人可以收阀', () => {
  const {
    s,
    g,
    q,
    crew: [a, b],
  } = enter(2)
  s.done = Array.from({ length: 13 }, (_, i) => i + 1)
  for (const p of [a, b])
    Object.assign(p, {
      x: stations[13].x,
      baseY: stations[13].baseY,
      z: stations[13].z + 2,
      scooter: true,
      yaw: 0,
    })
  const open = focusAction(g.map, a, s).target
  assert.ok(use(g, a))
  assert.equal(request(g, b, { type: 'use', level: 25, target: open }), undefined)
  for (let i = 0; i < 260; i++) g.tick(dt)
  assert.equal(q.pump, null)
  assert.equal(s.done.length, 13)
  assert.ok(use(g, b))
  for (let i = 0; i < 160; i++) g.tick(dt)
  assert.ok(use(g, a))
  assert.equal(s.done.length, 14)
})
