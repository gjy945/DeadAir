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
import { along, place, markers, shaft, squeeze, tar, dry, forkSide, tide, lateral } from '../public/karst.js'
import { karstTick } from '../src/karst.mjs'
const dt = 1 / 30
function enter(count, save) {
  const g = new Game({ level: 26, continuous: true, crossroads: true, solo: count === 1, save })
  if (!save) g.reseed(76009 * count)
  const crew = Array.from({ length: count }, (_, i) => g.add('测绘员' + i))
  g.input(crew[0], { type: 'start' })
  for (const p of crew) g.input(p, { type: 'ready', level: 26 })
  return { g, s: g.state, crew, q: g.state.karst }
}
function use(g, p) {
  const focus = focusAction(g.map, p, g.state)
  return focus && request(g, p, { type: 'use', level: 26, target: focus.target })
}
for (const count of [1, 2, 3, 4])
  test(count + ' 人从海底沿第九大道绳降穿过巨臂林地', () => {
    const { g, s, crew, q } = enter(count)
    const pos = (d) =>
      place(
        d,
        d > 520 && d < 710
          ? forkSide(s.nonce) * 7 * Math.min(1, (d - 520) / 16, (710 - d) / 20)
          : dry(d) * tar(d),
      )
    const log = () =>
      [
        s.done.length,
        g.elapsed,
        ...crew.map((p) => [along(p), lateral(p), p.baseY, p.gait, p.rappel, p.sinking].join('/')),
      ].join(',')
    for (const a of markers) {
      let i = 0
      for (; i < 16000; i++) {
        let arrived = true
        for (const p of crew) {
          const d = along(p),
            b = pos(Math.min(a.d, d + 1.65)),
            dist = Math.hypot(p.x - b.x, p.z - b.z)
          const moving = dist > 0.26 || p.rappel > 0
          if (moving) arrived = false
          if (count === 4 && moving && a.d - d > 5 && !squeeze(d + 4) && !p.vy && !p.lift)
            g.input(p, { type: 'jump', level: 26 })
          g.input(p, {
            type: 'keys',
            level: 26,
            yaw: Math.atan2(p.x - b.x, p.z - b.z),
            fwd: +moving,
            run: true,
            low: squeeze(d + 1) > 0.7 || squeeze(d) > 0.6,
          })
        }
        g.tick(dt)
        if (g.deaths) assert.fail('遇难 ' + log())
        if (arrived) break
      }
      if (i === 16000) assert.fail('卡住 ' + log())
      if (a.n === 7) while (tide(q) >= 0.34) g.tick(dt)
      if (a.n === 1) g.input(crew[0], { type: 'pulse', level: 26 })
      else
        for (const p of [3, 10].includes(a.n) ? crew : [crew[a.n % count]])
          assert.ok(use(g, p), '交互 ' + log())
      if (a.n !== 10) assert.equal(s.done.length, a.n + 1, log())
    }
    console.log(count, '人，秒', g.elapsed)
    assert.equal(g.map.episode, campaign.next(26))
    recordPace(8, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

test('七层出口接岩洞，十一种存档进度可用，丢弃伪造的进度', () => {
  assert.equal(campaign.next(25), 26)
  const save = record(enter(1).g.snapshot())
  for (let i = 0; i <= 10; i++) {
    const done = Array.from({ length: i }, (_, j) => j + 1)
    const { s, q, crew, g } = enter(4, { ...save, done, karst: { time: 369 } })
    assert.deepEqual(s.done, done)
    assert.equal(s.open, i === 10)
    assert.equal(q.time, 369)
    for (const p of crew) assert.ok(walkable(g.map, p.x, p.z, 0.24, false, p.baseY), '出生 ' + i)
  }
  assert.equal(enter(1, { ...save, done: [1, 3] }).s.done.length, 0)
})
test('低洞、分岔岩壁和井沿不穿模。走错岔路不会误取绳', () => {
  const {
    g,
    s,
    crew: [p],
  } = enter(1)
  const can = (d, low = false) => {
    const a = place(d)
    return walkable(g.map, a.x, a.z, 0.24, low, a.baseY)
  }
  assert.ok(can(399, true) && !can(399))
  assert.ok(!can(605))
  const rim = place(shaft + 0.1)
  assert.ok(!walkable(g.map, rim.x, rim.z, 0.24, false, place(shaft - 0.1).baseY))
  Object.assign(p, place(513))
  s.done = [1]
  g.input(p, { type: 'pulse', level: 26 })
  assert.equal(s.karst.echo.side, forkSide(s.nonce))
  Object.assign(p, place(605, -7 * forkSide(s.nonce)))
  use(g, p)
  assert.equal(s.done.length, 2)
  Object.assign(p, place(605, 7 * forkSide(s.nonce)))
  use(g, p)
  assert.equal(s.done.length, 3)
})
test('绳降按下即生效，转身不取消，队友稍后可独立使用。涨水无法开启闸门', () => {
  const {
    g,
    s,
    q,
    crew: [p, b],
  } = enter(2)
  s.done = [1, 2, 3]
  Object.assign(p, place(778))
  Object.assign(b, place(778))
  assert.ok(use(g, p))
  assert.equal(p.rappel, 18)
  assert.equal(s.done.length, 4)
  assert.ok(!use(g, p))
  g.input(p, { type: 'keys', level: 26, fwd: 1, yaw: Math.PI })
  for (let i = 0; i < 120; i++) g.tick(dt)
  assert.ok(p.rappel < 15 && !b.rappel)
  assert.ok(use(g, b))
  for (let i = 0; i < 550; i++) g.tick(dt)
  assert.ok([p, b].every((a) => !a.rappel && along(a) > shaft))
  s.done = [1, 2, 3, 4, 5, 6, 7]
  Object.assign(p, place(2960))
  q.time = 0
  use(g, p)
  assert.equal(s.done.length, 7)
  q.time = 6
  g.time += 1
  use(g, p)
  assert.equal(s.done.length, 8)
})
test('死亡飞蛾只追暴露的光源，熄灯后追到最后一次看见的位置，随后离开', () => {
  const {
    g,
    q,
    crew: [p, b],
  } = enter(2)
  const a = q.moths[0]
  Object.assign(p, place(a.home - 8))
  Object.assign(b, place(a.home - 4))
  karstTick(g, dt)
  assert.equal(a.target, 0)
  p.light = true
  karstTick(g, dt)
  assert.equal(a.target, p.id)
  const last = { ...a.last }
  p.light = false
  Object.assign(p, place(a.home - 36))
  for (let i = 0; i < 100; i++) karstTick(g, dt)
  assert.equal(a.mode, 'hunt')
  assert.deepEqual(a.last, last)
  for (let i = 0; i < 60; i++) karstTick(g, dt)
  assert.notEqual(a.mode, 'hunt')
  assert.equal(a.target, 0)
})
test('焦油会致命，单人回到营地，不带回下沉进度', () => {
  const {
    g,
    s,
    crew: [p],
  } = enter(1)
  s.done = [1, 2, 3, 4]
  Object.assign(p, place(1380))
  assert.ok(use(g, p))
  Object.assign(p, place(1500, -4), { immune: 0 })
  for (let i = 0; i < 186; i++) g.tick(dt)
  assert.equal(g.deaths, 1)
  for (let i = 0; i < 130; i++) g.tick(dt)
  assert.ok(!p.out && !p.sinking)
  assert.ok(Math.abs(along(p) - 1382) < 1)
})
test('岩洞模型完整，署名、内嵌许可与发布摘要一致', () => {
  const dir = new URL('../public/karst/', import.meta.url)
  const db = JSON.parse(readFileSync(new URL('sources.json', dir)))
  const credits = readFileSync(new URL('../CREDITS.md', import.meta.url), 'utf8')
  assert.deepEqual(
    Object.keys(db).sort(),
    readdirSync(dir)
      .filter((k) => k.endsWith('.glb'))
      .sort(),
  )
  assert.equal(Object.keys(db).length, 8)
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
test('联机死亡只观战，两人都陷进焦油才回营地', () => {
  const {
    g,
    s,
    crew: [a, b],
  } = enter(2)
  s.done = [1, 2, 3, 4]
  Object.assign(a, place(1380))
  assert.ok(use(g, a))
  Object.assign(a, place(1500, -4), { immune: 0 })
  for (let i = 0; i < 310; i++) g.tick(dt)
  assert.ok(a.out && a.spectator && !b.out)
  Object.assign(b, place(1500, -4), { immune: 0 })
  for (let i = 0; i < 330; i++) g.tick(dt)
  assert.equal(g.deaths, 2)
  for (const p of [a, b]) assert.ok(!p.out && !p.sinking && Math.abs(along(p) - 1382) < 1.1)
})
