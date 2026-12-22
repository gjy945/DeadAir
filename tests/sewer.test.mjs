import { recordPace } from './route-pace.mjs'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { record } from '../public/districts.js'
import { campaign, walkable, episodes, jump } from '../public/levels.js'
import {
  echoText,
  isWet,
  coldValve,
  at,
  dist,
  stations,
  items,
  crest,
  steamAt,
  pattern,
  pocket,
  tunnels,
  wallAt,
  blocked,
  raftX,
} from '../public/sewer.js'
const dt = 1 / 30
function enter(count = 1, n = 0, seed = 30, save) {
  const g = new Game({
    level: 29,
    continuous: true,
    crossroads: true,
    solo: count === 1,
    save: save ?? {
      rev: 4,
      level: 29,
      continuous: true,
      done: Array.from({ length: n }, (_, i) => i + 1),
      nonce: seed,
    },
  })
  const crew = Array.from({ length: count }, (_, k) => g.add('巡渠' + k))
  g.input(crew[0], { type: 'start' })
  for (const p of crew) g.input(p, { type: 'ready', level: 29 })
  return { g, crew, s: g.state, q: g.state.sewer }
}
const use = (g, p) => {
  const f = focusAction(g.map, p, g.state)
  return f && request(g, p, { type: 'use', level: 29, target: f.target })
}
const ping = (g, p) => g.input(p, { type: 'pulse', level: 29 })
const look = (g, p, yaw = 0, pitch = 0, fwd = 0) =>
  g.input(p, { type: 'keys', level: 29, fwd, side: 0, yaw, pitch })
for (let count = 1; count <= 4; count++)
  test(count + '人走完排水路线，走岔路、敲管、过急流和热管，全部进入 Level 2', () => {
    const { g, crew, s, q } = enter(count, 0, 44 + count)
    const p = crew[0],
      east = pocket(s) === 70
    const here = () =>
      JSON.stringify({
        n: s.done.length,
        time: q.time,
        x: p.x,
        z: p.z,
        dead: g.deaths,
        tap: q.tap,
        bite: q.bite,
        wash: q.wash,
        heat: q.heat,
        dry: q.dry,
      })
    const step = () => {
      g.tick(dt)
      if (g.deaths) assert.fail(here())
    }
    function leg(i, j, dx = 0, dz = 0) {
      const dest = at(i, j, dx, dz)
      for (let k = 0; k < 6000; k++) {
        let arrived = true
        for (const a of crew) {
          const close = dist(a, dest) < 0.115
          if (!close) arrived = false
          const yaw = Math.atan2(a.x - dest.x, a.z - dest.z)
          const face = q.eyes.some((e) => dist(a, e) < 12 && e.quiet <= q.time)
          look(g, a, yaw, face ? -0.84 : 0, close ? 0 : 1)
          if (!a.capacitor && q.rats.some((r) => dist(a, r) < 5.9 && !blocked(a, r))) ping(g, a)
        }
        step()
        if (arrived) return
      }
      assert.fail('未到 ' + [i, j] + here())
    }
    function press(n) {
      const a = crew[n % count]
      look(g, a, 0, n === 12 ? 0.8 : -0.4)
      assert.ok(use(g, a), here())
      assert.equal(s.done.length, n + 1, here())
    }
    const wait = (fn) => {
      for (let i = 0; i < 1800; i++) {
        if (fn()) return
        step()
      }
      assert.fail(here())
    }
    leg(20, 94)
    press(0)
    leg(20, 84)
    leg(34, 84)
    if (count === 2 || count === 3) {
      leg(34, 80)
      leg(26, 80)
      leg(26, 72)
      press(1)
      leg(26, 66)
      leg(34, 66)
    } else {
      leg(34, 72)
      press(1)
    }
    leg(34, 62)
    leg(16, 62, 0.18)
    press(2)
    leg(12, 62)
    leg(12, 42, 0, -0.98)
    leg(42, 42, 0, -0.98)
    leg(42, 37)
    press(3)
    leg(42, 25)
    leg(62, 25)
    leg(62, 30)
    press(4)
    if (east) {
      leg(62, 32)
      leg(70, 32)
      leg(70, 39)
      press(5)
      leg(70, 46)
      leg(62, 46)
    } else {
      leg(62, 39)
      press(5)
    }
    leg(62, 51)
    leg(78, 51)
    leg(78, 64)
    wait(() => dist(q.rats[3], stations[6]) > 3.6)
    press(6)
    leg(78, 73)
    leg(58, 73)
    leg(58, 85)
    ping(g, p)
    for (const side of pattern(s)) {
      look(g, p, (-side * Math.PI) / 2)
      assert.ok(use(g, p), here())
      for (let k = 0; k < 6; k++) step()
    }
    assert.equal(s.done.length, 8)
    leg(58, 96)
    press(8)
    wait(() => q.time >= q.launch + 44)
    assert.ok(Math.abs(p.x - 364) < 0.4, here())
    leg(91, 94)
    press(9)
    leg(91, 93, -1)
    leg(91, 63, -1)
    leg(109, 63)
    leg(109, 57)
    wait(() => crest(q.time))
    press(10)
    leg(109, 37)
    wait(() => !steamAt(q.time))
    press(11)
    leg(109, 31)
    leg(94, 31, -1)
    leg(94, 17, -1)
    leg(94, 17)
    press(12)
    leg(94, 10)
    leg(71, 10)
    leg(71, 2.5)
    leg(71.71, 2.5)
    ping(g, p)
    const cold = items.find((a) => a.n === 13 && a.side === coldValve(s))
    look(g, p, Math.atan2(p.x - cold.x, p.z - cold.z))
    assert.ok(use(g, p), here())
    assert.equal(s.done.length, 14, here())
    leg(71, 2.5)
    leg(71, 1.7)
    for (const a of crew) assert.ok(use(g, a), here())
    assert.equal(g.map.episode, 6)
    console.log('排水路线', count, g.elapsed)
    recordPace(34, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

test('三十个章节按路线贯通，旧索引不动，全部排水存档能落脚', () => {
  assert.equal(episodes.length, 30)
  assert.equal(campaign.order.length, 30)
  assert.equal(campaign.next(17), 29)
  assert.equal(campaign.next(29), 6)
  const save = record(enter().g.snapshot())
  for (let n = 0; n <= 14; n++) {
    const done = Array.from({ length: n }, (_, k) => k + 1)
    const { s, q, crew, g } = enter(4, n, 0, {
      ...save,
      done,
      sewer: { time: 90, ride: 32, dry: 28, tool: 14, beat: 2 },
    })
    assert.deepEqual(s.done, done)
    assert.equal(q.time, 90)
    assert.equal(q.unlocked, n >= 3)
    assert.equal(s.open, n === 14)
    if (n === 9) assert.equal(raftX(q), 328)
    if (n === 7) assert.equal(q.beat, 2)
    if (n === 3) assert.equal(q.dry, 28)
    for (const p of crew)
      assert.ok(walkable(g.map, p.x, p.z, 0.24, true, p.baseY), '存档 ' + n + ' ' + [p.x, p.z])
    assert.deepEqual(record(g.snapshot()).done, done)
  }
  for (const change of [
    { done: [1, 3] },
    { done: [false] },
    { nonce: -1, done: [1] },
    { nonce: 2 ** 32, done: [1] },
    { done: stations.map((o) => o.n + 1) },
  ])
    assert.deepEqual(enter(1, 0, 0, { ...save, ...change }).s.done, [])
  const { q } = enter(1, 0, 0, { ...save, done: [1, 2, 3], sewer: { time: Infinity, dry: NaN } })
  assert.equal(q.dry, 0)
  assert.equal(q.time, 0)
})
test('每段隧道和每处岔路双向连通，低顶、拦污栅、远端交互和重复包受校验', () => {
  for (const a of tunnels.values()) {
    assert.ok(!wallAt(a.x, a.z))
    for (const [mask, x, z] of [
      [1, 0, -4],
      [2, 4, 0],
      [4, 0, 4],
      [8, -4, 0],
    ]) {
      if (!(a.arms & mask)) continue
      assert.ok(!blocked(a, { x: a.x + x, z: a.z + z }))
    }
  }
  const {
    g,
    q,
    crew: [p],
    s,
  } = enter(1, 2)
  assert.equal(jump(g.map, p, {}), false)
  assert.equal(walkable(g.map, p.x, p.z, 0.24, false), false)
  const action = { type: 'use', level: 29, target: 'sewer/2' }
  assert.ok(!request(g, p, action))
  Object.assign(p, at(16, 62, 0.4), { yaw: Math.PI / 2 })
  assert.ok(!request(g, p, { ...action, level: 17 }))
  assert.ok(!request(g, p, { ...action, target: 'sewer/1' }))
  assert.equal(g.map.collision(63.57, 248), true)
  assert.ok(request(g, p, action))
  assert.ok(q.unlocked && p.gesture)
  look(g, p, -Math.PI / 2)
  assert.ok(!request(g, p, action))
  assert.equal(s.done.length, 3)
  assert.equal(g.map.collision(63.57, 248), false)
})
test('笑魇在低头后仍追到最后视点，关灯保持低头才脱险，绕弯后能回巢', () => {
  const {
    g,
    q,
    crew: [p],
  } = enter()
  const e = q.eyes[0]
  Object.assign(p, at(34, 65.75), { immune: 0, light: true, pitch: -0.88 })
  const step = (n) => {
    for (let i = 0; i < n; i++) g.tick(dt)
  }
  step(2)
  assert.equal(e.target, p.id)
  p.light = false
  step(45)
  assert.equal(e.target, p.id)
  step(25)
  assert.equal(e.target, null)
  assert.ok(e.quiet > q.time)
  Object.assign(e, at(32, 62), { quiet: 0 })
  Object.assign(p, at(20, 104))
  for (let i = 0; i < 1100; i++) {
    g.tick(dt)
    assert.ok(!wallAt(e.x, e.z))
  }
  assert.ok(dist(e, at(34, 64)) < 0.1)
})
test('猎犬背后无视野，迎面手电连闪三次逼退，敲管能引走尸鼠', () => {
  const {
    g,
    q,
    crew: [p],
  } = enter()
  Object.assign(p, at(100, 76), { light: true, immune: 0 })
  g.tick(dt)
  assert.equal(q.hound.mode, 'patrol')
  Object.assign(p, at(100, 80), { yaw: 0, pitch: 0 })
  for (let i = 0; i < 3; i++) {
    p.light = false
    g.tick(dt)
    p.light = true
    g.tick(dt)
    if (!i) assert.equal(q.hound.mode, 'hunt')
  }
  assert.equal(q.hound.mode, 'flee')
  Object.assign(p, at(78, 64), { yaw: 0, light: false })
  ping(g, p)
  for (let i = 0; i < 60; i++) g.tick(dt)
  assert.ok(dist(q.rats[3], stations[6]) > 3.5)
})
test('急流淘汰后分散掉落，队友尚在时只能观战，团灭回档找回未拾取物资', () => {
  const {
    g,
    q,
    crew: [p, b],
    s,
  } = enter(2, 3)
  const wash = (a) => {
    Object.assign(a, at(20, 42), { immune: 0 })
    q.time = 2
    for (let i = 0; i < 115; i++) g.tick(dt)
  }
  p.bag[0] = 'lamp'
  p.bag[1] = 'water'
  wash(p)
  assert.ok(p.out && p.spectator && !b.out)
  assert.equal(s.drops.length, 2)
  assert.ok(dist(...s.drops) > 0.23)
  assert.equal(s.remains[0].parts.length, 6)
  assert.ok(!request(g, b, { type: 'use', level: 29, rescue: p.id }))
  wash(b)
  assert.ok(b.out && p.out)
  for (let i = 0; i < 110; i++) g.tick(dt)
  assert.ok(!p.out && !b.out)
  assert.equal(s.drops.length, 0)
  assert.equal(p.bag[0], 'lamp')
  assert.equal(p.bag[1], 'water')
  assert.ok(dist(p, stations[2]) < 2 && dist(b, stations[2]) < 2)
  assert.equal(q.wash[p.id], 0)
})
test('下水道的模型和贴图与来源清单逐文件匹配', () => {
  const root = 'public/sewer/',
    db = JSON.parse(readFileSync(root + 'sources.json'))
  assert.deepEqual(
    Object.keys(db).sort(),
    readdirSync(root)
      .filter((f) => f !== 'sources.json')
      .sort(),
  )
  for (const [file, v] of Object.entries(db)) {
    assert.match(v.source, /^https:\/\/(sketchfab.com\/3d-models|tevy.dev\/models|polyhaven.com\/a)\//)
    assert.equal(v.license, file === 'rat.glb' ? 'CC-BY-4.0' : 'CC0-1.0')
    assert.equal(
      createHash('sha256')
        .update(readFileSync(root + file))
        .digest('hex'),
      v.sha256,
    )
  }
})

test('拐角水声边界随水槽走，回声字幕不能提前泄露敲击方向', () => {
  assert.ok(isWet(at(20, 84, 0.92, 0)))
  assert.ok(isWet(at(20, 84, 0, 0.92)))
  assert.ok(!isWet(at(20, 84, -0.92, 0)))
  assert.ok(!isWet(at(20, 84, 0, -0.92)))
  const {
    g,
    s,
    q,
    crew: [p],
  } = enter(1, 7)
  Object.assign(p, at(58, 85))
  ping(g, p)
  assert.doesNotMatch(echoText(s), /[东西]/)
  for (let i = 0; i < 17; i++) g.tick(dt)
  assert.equal(echoText(s).match(/[东西]/g).length, 1)
  for (let i = 0; i < 33; i++) g.tick(dt)
  assert.equal(echoText(s).match(/[东西]/g).length, 3)
})
