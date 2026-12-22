import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import {
  stations,
  dist,
  footing,
  bridgeY,
  onBridge,
  channel,
  pocket,
  peak,
  weatherAt,
  iceGate,
  openLane,
  buried,
  iceHeight,
} from '../public/summit.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 20, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('队员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 20 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 20, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 20, target })

test('雪峰模型和四套 2K 实景材质带有可查验的离线来源', () => {
  const dir = new URL('../public/summit/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 33)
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
const warp = (p, x, z) => Object.assign(p, { x, z, baseY: footing(x, z), immune: 0, vy: 0, lift: 0, yaw: 0 })
test('云隙、桥面和雪线断点都能恢复，横跨裂隙时保留高度差', () => {
  const { g } = enter(1, 99601),
    save = record(g.snapshot())
  for (let i = 0; i <= 8; i++) {
    const {
      g: game,
      team: [p],
    } = enter(1, 0, { ...save, done: Array.from({ length: i }, (_, k) => k + 1) })
    assert.equal(game.state.done.length, i)
    assert.ok(walkable(game.map, p.x, p.z, 0.24, false, p.baseY))
    assert.ok(Math.abs(p.baseY - footing(p.x, p.z)) < 0.24)
  }
  assert.ok(footing(790, 160) - footing(860, 3360) > 900)
  assert.ok(bridgeY - iceHeight(1120, 2499) > 75)
  assert.ok(onBridge({ x: 1120, z: 2499 }))
  assert.ok(Math.abs(footing(1120, 2499) - bridgeY + 1.06) < 0.01)
  assert.deepEqual(
    [0, 600, 1200, 1800, 3600, 7200].map((t) => weatherAt(t).temp),
    [-9, -24, -35, -46, -64, -88],
  )
  assert.equal(enter(1, 0, { ...save, done: [2] }).g.state.done.length, 0)
})
test('桥头蹲下能收绳，离开后失去保护。脚下滑出悬崖会坠落', () => {
  const {
    g,
    team: [a, b],
  } = enter(2, 559)
  g.state.done = [1, 2, 3]
  warp(a, 1120, 2510)
  a.low = true
  warp(b, 1120, 2499)
  b.gait = 3
  g.tick(dt)
  assert.ok(g.state.summit.braced)
  assert.ok(!b.arrest)
  a.low = false
  b.gait = 3
  g.tick(dt)
  assert.ok(b.arrest > 0)
  warp(a, 1127, 2508)
  for (let i = 0; i < 80 && !a.down; i++) {
    keys(g, a, 1127, 2499, 1)
    g.tick(dt)
  }
  assert.ok(g.deaths >= 1)
})
test('雪崩槽的掩体、冰门挤压、帐篷潜行和猎犬冻僵', () => {
  for (const [x, z, slide] of [
    [440, 2120, 9.45],
    [503, 1254, -1],
  ]) {
    const {
      g,
      team: [p],
    } = enter(1, 31)
    warp(p, x, z)
    g.state.summit.slide = slide
    g.state.summit.time = 2
    g.tick(dt)
    assert.ok(p.down)
  }
  const {
    g,
    team: [p],
  } = enter(1, 72)
  warp(p, 1160, 1715)
  p.low = true
  g.tick(dt)
  assert.equal(g.state.summit.dog, null)
  p.low = false
  g.tick(dt)
  assert.ok(g.state.summit.dog)
  warp(p, 1160, 1766)
  for (let i = 0; i < 465; i++) g.tick(dt)
  assert.ok(g.state.summit.dog.frozen)
})
for (const count of [1, 2, 3, 4])
  test(count + ' 人攀登、躲雪崩、结绳和呼叫 09 队全程', () => {
    const { g, team } = enter(count, count * 7797 + 109),
      p = team[0],
      s = g.state,
      q = s.summit
    function step() {
      g.tick(dt)
      if (g.deaths)
        assert.fail('遇难 ' + [s.done.length, q.time, q.slide, ...team.map((a) => [a.x, a.z, a.down, a.out])])
    }
    function stand(n) {
      for (let i = 0; i < n; i++) {
        for (const a of team) keys(g, a, a.x, a.z - 1, 0)
        step()
      }
    }
    function walk(x, z, run = true, low = false) {
      for (let i = 0; i < 16500; i++) {
        let reached = true
        for (const a of team) {
          const d = Math.hypot(a.x - x, a.z - z)
          if (d > 0.14) reached = false
          g.input(a, {
            type: 'keys',
            level: 20,
            fwd: +(d > 0.14),
            run,
            low,
            yaw: Math.atan2(a.x - x, a.z - z),
          })
        }
        step()
        if (reached) return
      }
      assert.fail('阻挡 ' + [s.done.length, x, z, ...team.map((a) => [a.x, a.z, a.baseY])])
    }
    function press(num, index = 0, aim) {
      const o = g.map.items.find((o) => o.n === num && o.index === index)
      walk(o.x, o.z + 1.72, num !== 5, num === 5)
      g.input(p, {
        type: 'keys',
        level: 20,
        fwd: 0,
        low: num === 5,
        yaw: Math.atan2(p.x - (aim?.x ?? o.x), p.z - (aim?.z ?? o.z)),
      })
      const choice = focusAction(g.map, p, s)
      assert.equal(choice?.o?.n, num, JSON.stringify([choice, s.done.length, p.x, p.z]))
      assert.ok(use(g, p))
    }
    press(1)
    walk(860, 3350)
    walk(360, 2925)
    press(2, pocket(s.nonce))
    walk(1120, 2525)
    press(3)
    walk(1120, 2510)
    walk(1120, 2488, false)
    walk(1120, 2480)
    walk(440, 2124)
    press(4)
    walk(427, 2121)
    stand(510)
    assert.equal(s.done.length, 4)
    walk(440, 2121)
    walk(1150, 1723)
    walk(1160, 1715, false, true)
    press(5)
    walk(1160, 1718, false, true)
    walk(1145, 1718, false, true)
    walk(510, 1285)
    walk(503, 1259)
    while (openLane(q.time) !== 0 || openLane(q.time + 2.5) !== 0) stand(1)
    walk(503, 1249)
    walk(510, 1230)
    assert.equal(s.done.length, 6)
    walk(1110, 866)
    press(7, 0, peak)
    assert.equal(s.done.length, 7)
    walk(590, 465)
    while (q.dial !== channel(s.nonce)) press(8, q.dial > channel(s.nonce) ? 0 : 2)
    press(8, 1)
    assert.ok(s.open)
    walk(790, 161.7)
    for (const a of team) {
      keys(g, a, 790, 160, 0)
      assert.ok(use(g, a))
    }
    assert.equal(g.map.episode, campaign.next(20))
    console.log(count + ' 人 ' + g.elapsed.toFixed(1) + ' 秒')
    recordPace(93, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

test('接收机拒绝远程使用，持有人离线转交，旧按键不能再调频', () => {
  const {
    g,
    team: [a, b],
  } = enter(2, 31)
  const s = g.state,
    q = s.summit
  warp(a, 860, 3361.8)
  assert.ok(use(g, a))
  const spot = buried(pocket(s.nonce))
  warp(b, spot.x, spot.z + 1.7)
  use(g, b)
  assert.equal(s.done.length, 1)
  assert.equal(q.carrier, a.id)
  g.drop(a.id)
  for (let i = 0; i < 7; i++) g.tick(dt)
  assert.equal(q.carrier, b.id)
  assert.ok(use(g, b))
  assert.equal(s.done.length, 2)
  s.done = [1, 2, 3, 4, 5, 6, 7]
  warp(b, 593, 461.7)
  const target = focusAction(g.map, b, s).target
  assert.ok(use(g, b, target))
  b.yaw = Math.PI
  assert.equal(q.dial, 145)
  for (let i = 0; i < 7; i++) g.tick(dt)
  b.yaw = 0
  assert.ok(!use(g, b, target))
  assert.equal(q.dial, 145)
  const restored = enter(1, 0, record(g.snapshot())).g
  assert.equal(restored.state.summit.dial, 145)
  assert.equal(restored.state.done.length, 7)
})
test('冰门收缩时挡住入口，完全退开后同一条通道可走', () => {
  const { g } = enter(1, 15)
  const a = iceGate(0),
    b = iceGate(1)
  for (const t of [0, 1, 4, 7, 9, 12]) {
    g.state.summit.time = t
    g.tick(dt)
    for (const [i, v] of [a, b].entries())
      assert.equal(g.map.collision(v.x, v.z + 2.5), openLane(t + dt) !== i)
  }
})
