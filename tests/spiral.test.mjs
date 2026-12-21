import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { layout, near, move, campaign, len, clear, path, walkable } from '../public/levels.js'
import { stationFloor, span, turns, side, onStair, tideWindow, deckY, dialPhase } from '../public/spiral.js'
import { stairHunt } from '../src/spiral.mjs'
import { bodyFits } from '../public/pursuit-space.js'
import { separation } from '../public/strata.js'
const level = 13
function start(count = 1, save, continuous = false) {
  const g = new Game({ level, solo: count === 1, continuous, save })
  for (let i = 0; i < count; i++) g.add('值班员' + i)
  g.input(g.players[0], { type: 'start', level })
  for (const p of g.players) {
    g.input(p, { type: 'ready', level })
    p.immune = 9999
  }
  return g
}
function ticks(g, n) {
  for (let i = 0; i < n; i++) g.tick(1 / 30)
}
function walk(map, p, x, z, run = false) {
  p.yaw = Math.atan2(p.x - x, p.z - z)
  let frames = 0
  while (Math.hypot(p.x - x, p.z - z) > (run ? 0.091 : 0.042)) {
    move(map, p, { side: 0, fwd: 1, run }, 1 / 30)
    assert.ok(++frames < 500, '路径中断 ' + JSON.stringify({ x, z, at: [p.x, p.z, p.baseY] }))
    assert.ok(p.baseY > 0 && !p.lift)
  }
  return frames / 30
}
test('Level 54 · 按脚下支撑连续走完 88 段楼梯和 16 间侧室，反向爬回一圈', () => {
  const map = layout(level),
    p = { ...map.spawn, stamina: 1 }
  assert.equal(campaign.next(7), 13)
  assert.equal(campaign.next(13), 4)
  let time = 0
  for (let k = 1; k <= turns * 4; k++) {
    const a = onStair(k * side)
    time += walk(map, p, a.x, a.z)
    assert.ok(Math.abs(a.baseY - p.baseY) < 0.01)
    const wing = map.shaft.wings.find((w) => w.floor === k / 4)
    if (!wing) continue
    for (const { c, back } of wing.rooms) {
      time += walk(map, p, c, 39)
      time += walk(map, p, c, back + 3.25)
      time += walk(map, p, c, 39)
    }
    time += walk(map, p, 26, 39)
  }
  console.log('楼梯间全步行采样秒数', Math.round(time))
  assert.ok(time > 1200 && time < 1800, time + 's')
  for (let k = turns * 4 - 1; k >= turns * 4 - 4; k--) {
    const a = onStair(k * side)
    walk(map, p, a.x, a.z, true)
    assert.ok(Math.abs(a.baseY - p.baseY) < 0.01)
  }
})
function aim(g, p, n, channel = 0, d = 1.4) {
  const o = g.map.items.find((o) => o.n === n && o.channel === channel)
  Object.assign(p, {
    baseY: o.baseY,
    x: o.x + Math.sin(o.rot) * d,
    z: o.z + Math.cos(o.rot) * d,
    yaw: o.rot,
    pitch: 0,
    vy: 0,
    lift: 0,
  })
  assert.ok(walkable(g.map, p.x, p.z, 0.24, false, p.baseY), o.label)
  if (d < 2.2) assert.equal(near(g.map, p), o)
  return o
}
function use(g, p, n, channel = 0) {
  const o = aim(g, p, n, channel)
  assert.equal(request(g, p, { type: 'use', target: 'use/' + o.id, level }), true, o.label)
  p.yaw += Math.PI
}
test('Level 54 · 七个操作点单人、双人及四人共用进度，单人六秒内可实际跑到另一台绞盘', () => {
  for (const count of [1, 2, 4]) {
    const g = start(count),
      s = g.state,
      p = g.players[0],
      q = g.players.at(-1)
    use(g, p, 8)
    assert.equal(p.out, false)
    use(g, q, 1, 1 - tideWindow(s.nonce))
    assert.equal(s.done.length, 0)
    use(g, p, 1, tideWindow(s.nonce))
    assert.deepEqual(s.done, [1])
    while (Math.abs(dialPhase(g.time, s.nonce)) >= 0.35) ticks(g, 1)
    use(g, p, 2)
    const mask = [3, 7, 6]
    const steps = [1, 2, 3, 4, 5, 6, 7].find(
      (v) => mask.reduce((a, k, i) => (v & (1 << i) ? a ^ k : a), s.flow) === 7,
    )
    for (let i = 0; i < 3; i++) if (steps & (1 << i)) use(g, q, 3, i)
    assert.equal(s.flow, 7)
    use(g, p, 4)
    ticks(g, 92)
    use(g, p, 4, 1)
    use(g, p, 5)
    if (count === 1) {
      const b = g.map.items.find((o) => o.n === 5 && o.channel === 1)
      const sec =
        walk(g.map, p, 7.8, 37.52, true) +
        walk(g.map, p, 18.2, 37.52, true) +
        walk(g.map, p, b.x, b.z + 1.36, true)
      assert.ok(sec < 6)
      ticks(g, Math.ceil(sec * 30))
      p.yaw = 0
      assert.equal(near(g.map, p), b)
      request(g, p, { type: 'use', level })
    } else use(g, q, 5, 1)
    assert.ok(s.done.includes(5))
    use(g, p, 6)
    ticks(g, Math.ceil((s.cable.ready - g.time) * 30) + 1)
    for (let i = 0; i < s.cable.count; i++) {
      use(g, p, 6)
      ticks(g, 8)
    }
    ticks(g, 54)
    assert.ok(s.done.includes(6))
    aim(g, q, 7, 0, 4.2)
    q.light = true
    ticks(g, 72)
    assert.deepEqual(s.done, [1, 2, 3, 4, 5, 6, 7])
    assert.ok(s.open)
    for (const player of g.players) use(g, player, 8)
    assert.equal(g.phase, 'end')
  }
})
test('Level 54 · 同坐标隔层拒绝交互与视听穿板，连续存档恢复至正确的支廊高度', () => {
  const g = start(2, undefined, true),
    p = g.players[0]
  const o = aim(g, p, 1, tideWindow(g.state.nonce))
  p.baseY = deckY(5)
  assert.equal(clear(g.map, p, o), false)
  assert.ok(!request(g, p, { type: 'use', target: 'use/' + o.id, level }))
  assert.ok(g.map.space.acoustics(p, o) > separation(p, o))
  use(g, p, 1, tideWindow(g.state.nonce))
  use(g, p, 5)
  const save = JSON.parse(JSON.stringify(record(g.snapshot())))
  const restored = start(1, save, true)
  assert.equal(restored.players[0].baseY, deckY(stationFloor(1)))
  assert.deepEqual(restored.state.done, [1])
  assert.equal(restored.state.winches, undefined)
})
test('Level 54 · 猎犬只追同一段梯路的玩家，失去视线后实走到末次位置再离开', () => {
  const g = start(),
    p = g.players[0],
    e = g.enemy
  Object.assign(e, onStair(span + 5), { yaw: Math.PI })
  Object.assign(p, onStair(span * 2 + 3), { immune: 0 })
  stairHunt(g, 1 / 30)
  assert.notEqual(e.mode, 'hunt')
  Object.assign(p, onStair(span + 15))
  stairHunt(g, 1 / 30)
  assert.equal(e.mode, 'hunt')
  assert.equal(e.pursuing, p.id)
  assert.ok(path(g.map, e, onStair(span + 29), true)?.length)
  Object.assign(p, onStair(span * 2 + 3))
  let searching = 0
  for (let i = 0; i < 300; i++) {
    const before = { ...e }
    g.time += 1 / 30
    stairHunt(g, 1 / 30)
    assert.ok(separation(e, before) < 0.19)
    assert.ok(bodyFits(g.map, e.x, e.z, undefined, e.baseY))
    if (e.mode === 'search') searching++
  }
  assert.ok(searching >= 90 && searching <= 151, '停留 ' + searching + ' 帧')
  assert.ok(len(e, onStair(span + 15)) > 3)
})
test('Level 54 · 实栏挡住侧移，断栏允许坠落，单人回到已完成的海窗层', () => {
  const g = start(),
    p = g.players[0]
  use(g, p, 1, tideWindow(g.state.nonce))
  Object.assign(p, onStair(7 * side + 6.9), { yaw: 0 })
  for (let i = 0; i < 45; i++) move(g.map, p, { fwd: 1, side: 0 }, 1 / 30)
  assert.ok(p.z > 37.05)
  Object.assign(p, onStair(7 * side + 4.7))
  for (let i = 0; i < 55; i++) move(g.map, p, { fwd: 1, side: 0 }, 1 / 30)
  assert.ok(p.lift > 20)
  ticks(g, 130)
  assert.ok(p.down > 0)
  ticks(g, 130)
  assert.equal(p.baseY, deckY(2))
  assert.equal(g.deaths, 1)
})
test('Level 54 · 猎犬背后静止不触发，交替照灯三次后沿梯道退避', () => {
  const g = start(2),
    e = g.enemy
  Object.assign(e, onStair(span + 18), { yaw: Math.PI })
  for (const p of g.players) Object.assign(p, onStair(span + 12), { immune: 0, yaw: 0, pitch: -0.16 })
  stairHunt(g, 1 / 30)
  assert.notEqual(e.mode, 'hunt')
  for (let i = 0; i < 3; i++) {
    Object.assign(e, { yaw: 0 })
    g.players[i % 2].light = true
    g.time += 0.25
    stairHunt(g, 1 / 30)
    g.players[i % 2].light = false
    g.time += 0.14
    stairHunt(g, 1 / 30)
    g.time += 0.12
    stairHunt(g, 1 / 30)
  }
  assert.ok(g.brain.fleeUntil > g.time)
  assert.equal(e.intent, 'retreat')
})
