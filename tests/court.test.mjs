import { recordPace } from './route-pace.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { record } from '../public/districts.js'
import { campaign, walkable, clear } from '../public/levels.js'
import { point, phone, hour, print, central, courtExit, glass, C } from '../public/court.js'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
function enter(count = 1, seed = 85, save) {
  const g = new Game({ level: 22, solo: count === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: count }, (_, k) => g.add('队员' + k))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 22 })
  return { g, team, m: g.map, s: g.state, q: g.state.court }
}
const dt = 1 / 30
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 22, target })
const locate = (p, o, yaw = 0) =>
  Object.assign(p, { x: o.x, z: o.z, baseY: o.baseY, yaw, pitch: 0, immune: 0, lift: 0, vy: 0 })
test('百窗庭的 46 个资源有离线来源及文件校验值', () => {
  const dir = new URL('../public/court/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 46)
  for (const [name, v] of Object.entries(files)) {
    const b = readFileSync(new URL(name, dir))
    assert.equal(v.license, 'CC0-1.0')
    assert.match(v.original, /^https:\/\/(tevy\.dev|dl\.polyhaven\.org)\//)
    assert.equal(createHash('sha256').update(b).digest('hex'), v.sha256)
    if (name.endsWith('.glb')) {
      const gl = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
      assert.ok(gl.buffers.every((o) => !o.uri) && gl.images.every((o) => !o.uri))
    }
  }
})
for (const [count, fast] of [
  [1, false],
  [2, false],
  [3, false],
  [4, false],
  [1, true],
  [4, true],
])
  test(
    count + (fast ? ' 人沿三处贴窗近道' : ' 人常规路线') + '，从拍摄入口到找回窗户，连续步行并走完七段楼梯',
    () => {
      const { g, team, s, m, q } = enter(count, count * 19327)
      const p = team[0],
        seed = s.nonce
      const find = (name, k = 0) => m.items.find((o) => o.action === name && o.k === k)
      function tick() {
        g.tick(dt)
        if (g.deaths)
          assert.fail(
            '遇难 ' + [s.done.length, q.time, ...team.map((a) => [a.x, a.z, a.baseY, a.grasp, a.daze])],
          )
      }
      function key(a, x, z, go, pitch = 0) {
        g.input(a, { type: 'keys', level: 22, fwd: go, yaw: Math.atan2(a.x - x, a.z - z), pitch, run: true })
      }
      function stand(time) {
        for (let i = 0; i < time * 30; i++) {
          for (const a of team) key(a, a.x, a.z - 1, 0)
          tick()
        }
      }
      function walk({ x, z, baseY }) {
        for (let j = 0; j < 720; j++) {
          let done = true
          for (const a of team) {
            const d = Math.hypot(a.x - x, a.z - z)
            if (d > 0.15) done = false
            key(a, x, z, +(d > 0.15))
          }
          tick()
          if (done) {
            if (baseY !== undefined)
              assert.ok(Math.abs(baseY - p.baseY) < 0.25, '错层 ' + [x, z, baseY, p.baseY])
            return
          }
        }
        assert.fail('堵住 ' + [q.time, s.done.length, x, z, ...team.map((a) => [a.x, a.z, a.baseY])])
      }
      function press(name, k = 0, all = false) {
        const o = find(name, k)
        for (const a of all ? team : [p]) {
          const gaze = name === 'clock' ? central : o
          key(a, gaze.x, gaze.z, 0, name === 'clock' ? -0.6 : 0)
          const focus = focusAction(m, a, s)
          assert.equal(
            focus?.o?.action,
            name,
            JSON.stringify([s.done.length, a.x, a.z, a.baseY, focus?.o?.action, name]),
          )
          assert.ok(use(g, a))
        }
      }
      function visit(name, k = 0) {
        const o = find(name, k)
        walk({ x: o.x + Math.sin(o.rot) * 1.3, z: o.z + Math.cos(o.rot) * 1.3, baseY: o.baseY })
        press(name, k)
      }
      visit('camera')
      press('photo')
      walk(point(-12, 22))
      walk(point(-12, 24.55))
      press('door')
      walk(point(-12, 28))
      for (const f of m.floors) {
        const i = f.f
        for (let j = i === 0 ? 1 : 0; j < f.route.length; j++) {
          const a = f.route[j]
          walk(a)
          if (fast && f.cut) {
            const { cut, side } = f.cut,
              w = f.wings[side]
            if (j === w.begin + 3) {
              for (const c of cut) walk(c)
              j = f.route.findIndex((v, k) => k > w.begin + 6 && v === cut.at(-1))
              assert.ok(j > 0)
              continue
            }
          }
          if (a === f.wings[0].middle && i === 0) {
            visit('tape')
            walk(a)
          }
          if (a === f.wings[1].middle && i === 1) {
            visit('phone', phone(seed))
            walk(a)
          }
          if ((i === 2 || i === 5) && a.i === -7 && a.j === (i === 2 ? 4 : -4)) {
            const z = i === 2 ? 12 : -12
            walk(point(-28, z, i))
            walk(point(i === 2 ? -3 : 2, z, i))
            if (i === 2) press('clock')
            else {
              press('expose')
              stand(5.5)
            }
            walk(point(28, z, i))
            j = f.route.findIndex((c) => c.i === 7 && c.j === (i === 2 ? -4 : 4))
            walk(f.route[j])
            continue
          }
          if (i === 2 && a === f.wings[2].middle) {
            visit('dial')
            for (let k = 1; k < hour(seed); k++) {
              stand(0.2)
              press('dial')
            }
            walk(a)
          }
          if (i === 3 && a.x === find('cart').x && a.z === find('cart').z) {
            press('cart')
            stand(6.5)
          }
          if (i === 4 && a === f.wings[1].middle) {
            visit('switch', 0)
            visit('switch', 2)
            visit('bath')
            walk(a)
          }
          if (i === 6 && a === f.wings[2].middle) {
            visit('print', print(seed))
            walk(a)
          }
          if (i === 7 && a === f.wings[1].middle) {
            visit('project')
            walk(a)
          }
        }
        assert.equal(s.done.length, [3, 4, 6, 7, 9, 10, 11, 12][i])
      }
      walk(point(12, 28, 7))
      press('exit', 0, true)
      assert.equal(g.map.episode, campaign.next(22))
      console.log((fast ? '近道 ' : '全程 ') + count + ' 人 ' + g.elapsed.toFixed(1) + ' 秒')
      recordPace(188, g.players.length, g.elapsed)
      assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
    },
  )
test('楼层、桥栏、门口碰撞和按键去重共用同一份状态', () => {
  const {
    g,
    m,
    s,
    q,
    team: [a, b],
  } = enter(2)
  assert.equal(campaign.next(21), 22)
  assert.equal(m.windows.length, 155)
  assert.equal(m.wardWindows.length, 33)
  assert.equal(m.steps.length, 7)
  assert.ok(!clear(m, point(-28, 28), point(-28, 28, 1)))
  assert.equal(m.space.floor(C, C + 12, 7), 0)
  assert.equal(m.space.floor(C, C + 12, 8), 8)
  assert.ok(!walkable(m, C, C + 13.64, 0.24, false, 8))
  assert.ok(walkable(m, C, C + 13.64, 0.24, false, 0))
  const door = point(-12, 26)
  locate(a, point(-12, 24.12), Math.PI)
  const old = focusAction(m, a, s).target
  assert.ok(!walkable(m, door.x, door.z, 0.24, false, 0))
  assert.equal(use(g, b, old), undefined)
  assert.ok(use(g, a, old))
  locate(a, point(-6, 21), 0)
  assert.equal(q.open, true)
  assert.ok(walkable(m, door.x, door.z, 0.24, false, 0))
  locate(b, point(-12, 27.5))
  assert.equal(use(g, b, old), undefined)
  assert.equal(q.open, true)
  assert.ok(use(g, b))
  assert.equal(q.open, false)
})
test('连续模式十二个断点均可落地，保留拨钟和暗房的中间步骤，拒绝乱序进度', () => {
  const { g } = enter()
  const save = record(g.snapshot())
  for (let n = 0; n <= 12; n++) {
    const done = Array.from({ length: n }, (_, k) => k + 1)
    const {
      q,
      s,
      m,
      team: [p],
    } = enter(1, 0, { ...save, done, court: { time: 517, lights: 6, dial: 3 } })
    assert.deepEqual(s.done, done)
    assert.equal(q.time, 517)
    assert.equal(s.open, n === 12)
    assert.ok(walkable(m, p.x, p.z, 0.24, false, p.baseY), '断点 ' + n)
    assert.ok(Math.abs(m.space.floor(p.x, p.z, p.baseY + 0.2) - p.baseY) < 0.215, '支撑面 ' + n)
    if (n === 5) assert.equal(q.dial, 3)
    if (n === 7) assert.equal(q.lights, 6)
  }
  assert.deepEqual(enter(1, 0, { ...save, done: [2, 1] }).s.done, [])
})
test('入口消失前没留影会回档，站在木盘上有明确的撤离窗口', () => {
  const {
    g,
    q,
    team: [p],
  } = enter()
  p.immune = 0
  q.time = 154.9
  for (let i = 0; i < 8; i++) g.tick(dt)
  assert.equal(g.deaths, 1)
  for (let i = 0; i < 130; i++) g.tick(dt)
  assert.equal(p.down, 0)
  locate(p, central)
  for (let i = 0; i < 35; i++) g.tick(dt)
  assert.ok(p.daze > 0.3)
  locate(p, point(4, 0))
  for (let i = 0; i < 50; i++) g.tick(dt)
  assert.equal(p.daze, 0)
  assert.equal(g.deaths, 1)
})
test('队友能守住窗户。全员转身后窗才改变，盯住走廊影子能让它停步', () => {
  const {
    g,
    s,
    q,
    m,
    team: [p, b],
  } = enter(2, 0)
  const pane = m.windows[7]
  locate(p, point(0, 4))
  locate(b, point(0, -3), Math.atan2(C - pane.x, C - 3 - pane.z))
  q.time = 5.99
  g.tick(dt)
  assert.equal(q.changes[7], undefined)
  for (const a of [p, b]) a.yaw = Math.atan2(pane.x - a.x, pane.z - a.z)
  q.time = 5.99
  g.tick(dt)
  assert.equal(q.changes[7], 1)
  const a = q.shades[0],
    c = m.floors[a.f].route[a.i + 1]
  locate(p, c, Math.atan2(c.x - a.x, c.z - a.z))
  const x = a.x,
    z = a.z
  for (let i = 0; i < 13; i++) g.tick(dt)
  assert.equal(a.mode, 'still')
  assert.equal(a.x, x)
  assert.equal(a.z, z)
  p.yaw += Math.PI
  g.tick(dt)
  assert.equal(a.mode, 'still')
  for (let i = 0; i < 51; i++) g.tick(dt)
  assert.ok(Math.hypot(a.x - x, a.z - z) > 0.1 && Math.hypot(a.x - x, a.z - z) < 2)
  assert.equal(a.mode, 'hunt')
  assert.ok(p.chased)
  s.done = Array.from({ length: 9 }, (_, i) => i + 1)
  q.armed = true
  locate(p, q.watch)
  locate(b, point(12, -12, 5), Math.PI)
  for (let i = 0; i < 35; i++) g.tick(dt)
  assert.equal(q.blind, 0)
  b.yaw = 0
  for (let i = 0; i < 165; i++) g.tick(dt)
  assert.equal(s.done.length, 10)
})
test('窗户从同侧近身抓人，后退能脱身。双人死亡观战、物资散落与团灭回档', () => {
  const {
    g,
    s,
    m,
    q,
    team: [a, b],
  } = enter(2)
  const win = m.windows.find((o) => o.f === 0 && o.side === 0 && glass(o.id, 0))
  const close = { ...win, z: win.z + 1.5 }
  locate(a, close)
  locate(b, { ...win, z: win.z + 4 })
  a.bag[0] = 'water'
  for (let j = 0; j < 8; j++) g.tick(dt)
  assert.ok(a.grasp > 0.2 && a.grasp < 1)
  locate(a, { ...win, z: win.z + 3.5 })
  g.tick(dt)
  assert.equal(a.grasp, 0)
  locate(a, close)
  for (let j = 0; j < 26; j++) g.tick(dt)
  assert.ok(a.spectator && a.out)
  assert.equal(s.remains.length, 1)
  assert.ok(s.drops.some((o) => o.kind === 'water'))
  assert.equal(q.carrier, b.id)
  locate(b, close)
  for (let j = 0; j < 26; j++) g.tick(dt)
  assert.equal(s.remains.length, 2)
  for (let j = 0; j < 110; j++) g.tick(dt)
  assert.equal(s.remains.length, 0)
  assert.ok(!a.out && !b.out)
  assert.equal(a.bag[0], 'water')
})
