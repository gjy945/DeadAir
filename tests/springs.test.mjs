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
  along,
  goals,
  springSide,
  angleAt,
  place,
  lateral,
  steam,
  low,
  warmLine,
  reef,
  seam,
  dist,
  band,
} from '../public/springs.js'
const dt = 1 / 30
function enter(n, save) {
  const g = new Game({ level: 28, continuous: true, crossroads: true, solo: n === 1, save })
  if (!save) g.reseed(613 * n)
  const crew = Array.from({ length: n }, (_, k) => g.add('泉客' + k))
  g.input(crew[0], { type: 'start' })
  for (const p of crew) g.input(p, { type: 'ready', level: 28 })
  return { g, crew, s: g.state, q: g.state.springs }
}
function use(g, p) {
  const f = focusAction(g.map, p, g.state)
  return f && request(g, p, { type: 'use', level: 28, target: f.target })
}
function line(d, sign) {
  if (d < 26) return d > 18 ? 1.13 : 0
  if (d < 410) return 7 * band(d, 278, 399, 26) * sign
  if (d < 780) return warmLine(d) * band(d, 542, 770, 12)
  if (d < 1970) return reef(d) * band(d, 1590, 1960, 25)
  if (d < 3200) return seam(d) * band(d, 2690, 3200, 28)
  return band(d, 3242, 3254, 4) * 1.57
}
for (const count of [1, 2, 3, 4])
  test(count + ' 人同行逆流，跨礁脊到黑石原，现场退出进泳池', () => {
    const { g, crew, s, q } = enter(count)
    const sign = springSide(s.nonce)
    const info = (p) =>
      [
        count,
        g.elapsed,
        s.done.length,
        along(p),
        lateral(p),
        p.low,
        p.ascent,
        p.lift,
        q.charge,
        q.exposure,
      ].join('/')
    for (const a of goals) {
      const n = a.n
      const target = n === 3 ? place(338, sign * 7) : n === 12 ? place(3248, 1.57) : a
      for (let i = 0; ; i++) {
        let ready = true
        for (const p of crew) {
          const d = along(p),
            close = dist(p, target) < 0.29
          if (!close || p.ascent || p.lift || p.vy) ready = false
          const u = Math.min(a.d, d + 1.25)
          const b = u === a.d ? target : place(u, line(u, sign))
          const crouch = (n === 11 && close) || low(d + 2.6) > 0.08 || low(d) > 0.08
          if (
            count === 4 &&
            n !== 4 &&
            n !== 11 &&
            !p.ascent &&
            !crouch &&
            low(d + 7) === 0 &&
            a.d - d > 9 &&
            d > 30 &&
            d < 3200
          )
            g.input(p, { type: 'jump', level: 28 })
          g.input(p, {
            type: 'keys',
            level: 28,
            yaw: close
              ? n === 10
                ? Math.PI
                : n === 12
                  ? Math.PI / 2
                  : angleAt(a.d)
              : Math.atan2(p.x - b.x, p.z - b.z),
            pitch: close ? 0.79 : 0,
            run: true,
            low: crouch,
            side: 0,
            fwd: close ? 0 : 1,
          })
        }
        g.tick(dt)
        if (ready) break
        if (i > 19000) assert.fail('卡住 ' + info(crew[0]))
      }
      if (n === 6) while (steam(q.time) > 0.42) g.tick(dt)
      if (n === 3 || n === 11) g.input(crew[0], { type: 'pulse', level: 28 })
      if (n === 4) assert.equal(q.charge, 100)
      if (n === 11) assert.equal(q.exposure, 100)
      for (const p of [2, 13].includes(n) ? crew : [crew[n % count]]) assert.ok(use(g, p), info(p))
      if (n !== 13) assert.equal(s.done.length, n + 1, info(crew[0]))
    }
    assert.equal(g.map.episode, 2)
    console.log('泉路', count, g.elapsed)
    recordPace(27, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })
test('接入花园与池室之间，存档锚点可站立，伪造跳段无效', () => {
  assert.equal(campaign.next(27), 28)
  assert.equal(campaign.next(28), 2)
  const save = record(enter(1).g.snapshot())
  for (let n = 0; n <= 13; n++) {
    const done = Array.from({ length: n }, (_, i) => i + 1)
    const { g, s, q, crew } = enter(4, { ...save, done, springs: { time: 145, charge: 75, exposure: 10 } })
    assert.deepEqual(s.done, done)
    assert.equal(q.time, 145)
    assert.equal(s.open, n === 13)
    for (const p of crew)
      assert.ok(walkable(g.map, p.x, p.z, 0.24, false, p.baseY), '存档 ' + n + ' ' + along(p))
  }
  for (const done of [[1, 3], [false], Array.from({ length: 14 }, (_, i) => i + 1)])
    assert.deepEqual(enter(1, { ...save, done }).s.done, [])
})
test('岩体泉的模型和贴图与来源清单逐文件匹配', () => {
  const root = 'public/springs/',
    db = JSON.parse(readFileSync(root + 'sources.json'))
  assert.deepEqual(
    Object.keys(db).sort(),
    readdirSync(root)
      .filter((f) => f !== 'sources.json')
      .sort(),
  )
  for (const [file, v] of Object.entries(db)) {
    assert.match(v.source, /^https:\/\/(tevy.dev\/models|polyhaven.com\/a)\//)
    assert.equal(v.license, 'CC0-1.0')
    assert.equal(
      createHash('sha256')
        .update(readFileSync(root + file))
        .digest('hex'),
      v.sha256,
    )
  }
})
function checkpoint(n, count = 1) {
  const save = record(enter(1).g.snapshot())
  return enter(count, { ...save, done: Array.from({ length: n }, (_, i) => i + 1) })
}
test('拒绝冒名、远端、跨关和同拍重发，按下后立即锁定动作', () => {
  const {
    g,
    crew: [p],
    s,
  } = enter(1)
  const msg = { type: 'use', target: 'springs/0', level: 28 }
  assert.ok(!request(g, p, msg))
  Object.assign(p, place(6, -0.94))
  assert.ok(!request(g, p, { ...msg, level: 27 }))
  assert.ok(!request(g, p, { ...msg, target: 'springs/2' }))
  assert.ok(request(g, p, msg))
  assert.equal(p.gesture.kind, 'use')
  assert.deepEqual(s.done, [1])
  assert.ok(!request(g, p, msg))
})
test('低洞挡直立，逆流走侧边比踩白浪快，水下落脚点随礁脊下降', async () => {
  const { g } = enter(1)
  const { pace, spate, support } = await import('../public/springs.js')
  const a = place(121, spate(121)),
    b = place(121, spate(121) - 1)
  assert.equal(walkable(g.map, a.x, a.z, 0.24, false, a.baseY), false)
  assert.ok(walkable(g.map, a.x, a.z, 0.24, true, a.baseY))
  assert.ok(pace(a) < pace(b))
  const dry = place(1789, reef(1789)),
    wet = place(1789, reef(1789) + 4)
  assert.ok(support(dry.x, dry.z) > support(wet.x, wet.z) + 0.7)
  assert.ok(g.map.space.blocks(place(338, 7), place(338, -7)))
})
test('两人分开登瀑并松键，后到者可用绳，期间不重复计进度', () => {
  const {
    g,
    s,
    crew: [p, b],
  } = checkpoint(2, 2)
  Object.assign(p, place(19.5, 1.13))
  Object.assign(b, place(19.5, 1.13))
  assert.ok(use(g, p))
  assert.ok(p.ascent > 0)
  g.input(p, { type: 'keys', level: 28, fwd: 0, side: 0, yaw: Math.PI, pitch: 0 })
  for (let i = 0; i < 165; i++) g.tick(dt)
  assert.equal(along(p), 26)
  assert.ok(along(b) < 21)
  assert.ok(use(g, b))
  for (let i = 0; i < 165; i++) g.tick(dt)
  assert.equal(along(b), 26)
  assert.equal(s.done.length, 3)
})
test('岔泉根据种子换边，烫的铁壶拿不走，测量结果同步给全队', () => {
  for (const count of [1, 2]) {
    const { g, crew, s, q } = enter(count)
    s.done = [1, 2, 3]
    const side = springSide(s.nonce)
    Object.assign(crew[0], place(338, -side * 7))
    assert.ok(use(g, crew[0]))
    assert.equal(s.done.length, 3)
    g.input(crew[0], { type: 'pulse', level: 28 })
    assert.ok(g.snapshot().s.springs.probe.degrees > 35)
    const b = crew.at(-1)
    Object.assign(b, place(338, side * 7))
    assert.ok(use(g, b))
    assert.equal(s.done.length, 4)
  }
})
test('共用铁壶不会按人数加速，烫水和腾空都不能灌壶', () => {
  for (const count of [1, 4]) {
    const { g, q, crew } = checkpoint(4, count)
    for (const p of crew) Object.assign(p, place(680, warmLine(680) + 3))
    for (let i = 0; i < 30; i++) g.tick(dt)
    assert.equal(q.charge, 0)
    for (const p of crew) Object.assign(p, place(680, warmLine(680)), { lift: 0.5, vy: 1 })
    g.tick(dt)
    assert.equal(q.charge, 0)
    for (const p of crew) Object.assign(p, { lift: 0, vy: 0 })
    for (let i = 0; i < 30; i++) g.tick(dt)
    assert.ok(Math.abs(q.charge - 9) < 0.001)
  }
})
test('相机要求关灯对准亮处，气孔喷气时顶开壶，俯身才能听见地声', () => {
  for (const n of [5, 6, 9, 10, 11]) {
    const {
      g,
      crew: [p],
      q,
      s,
    } = checkpoint(n)
    Object.assign(p, place(goals[n].d, goals[n].x - place(goals[n].d).x), { yaw: 0, pitch: 0, low: false })
    q.time = 1
    q.exposure = 100
    assert.ok(use(g, p))
    assert.equal(s.done.length, n)
    for (let i = 0; i < 6; i++) g.tick(dt)
    Object.assign(p, {
      pitch: 0.81,
      yaw: n === 10 ? Math.PI : angleAt(goals[n].d),
      low: true,
      light: n === 5,
    })
    if (n === 5) {
      assert.ok(use(g, p))
      assert.equal(s.done.length, n)
      for (let i = 0; i < 6; i++) g.tick(dt)
      p.light = false
    }
    q.time = 3.6
    assert.ok(use(g, p))
    assert.equal(s.done.length, n + 1)
  }
})
test('听石前的进度跨存档保留，出口等齐队友才换关', () => {
  const { g, s, q, crew } = checkpoint(11, 2)
  q.exposure = 48
  assert.equal(enter(1, record(g.snapshot())).q.exposure, 48)
  const b = checkpoint(13, 2)
  for (const p of b.crew) Object.assign(p, place(3269))
  assert.ok(use(b.g, b.crew[0]))
  assert.equal(b.g.map.episode, 28)
  assert.ok(use(b.g, b.crew[1]))
  assert.equal(b.g.map.episode, 2)
})
