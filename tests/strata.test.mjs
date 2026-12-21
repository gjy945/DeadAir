import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { point, path, move, jump, layout, walkable, clear } from '../public/levels.js'
import { Strata, separation } from '../public/strata.js'
import { elevation } from '../public/landing.js'
import { passage, slideBody } from '../public/pursuit-space.js'
import { visible } from '../src/perception.mjs'
import { waypoint, rememberTarget } from '../src/search.mjs'
import { strategy } from '../src/instinct.mjs'
import { casualty } from '../src/casualties.mjs'
import { focusItem } from '../public/supplies.js'
import { Prediction } from '../public/prediction.js'
const map = layout(10)
const walker = (i = 6, j = 13, baseY = 0) => ({ ...point(i, j), baseY, lift: 0, vy: 0, stamina: 1, yaw: 0 })
const keys = { run: true, side: 1, fwd: 0 }
const wait = { run: false, side: 0, fwd: 0 }
test('同一位置可叠三层，斜板遮挡不能靠采样步长越过', () => {
  const space = new Strata(12)
  space.slab(0, 6, 0, 9, 2.6)
  space.slab(0, 6, 0, 9, 5.2, 8, { alongZ: true })
  assert.deepEqual(space.layers(3, 4.5), [0, 2.6, 6.6])
  assert.equal(space.floor(3, 4.5, 6.4), 2.6)
  assert.equal(space.floor(3, 4.5, 7), 6.6)
  assert.ok(Math.abs(space.headroom(3, 4.5, 2.6) - 6.48) < 1e-8)
  assert.ok(space.blocks({ x: 1, z: 0 }, { x: 1, z: 9 }, 5.8, 5.8))
  assert.ok(!space.blocks({ x: 1, z: 0 }, { x: 1, z: 9 }, 6.4, 9.2))
})
test('过桥和回程连续接地，上下楼没有跳跃、摔落或高度抖动', () => {
  const p = { ...walker(), chased: true }
  for (const side of [1, -1]) {
    let high = 0
    for (let i = 0; i < 190; i++) {
      const before = p.baseY
      move(map, p, { ...keys, side }, 1 / 30)
      high = Math.max(high, p.baseY)
      assert.ok(Math.abs(before - p.baseY) < 0.07)
      assert.ok(!p.lift && !p.vy)
    }
    assert.equal(high, 2.12)
    assert.equal(p.baseY, 0)
  }
  assert.ok(Math.abs(p.x - point(6, 13).x) < 1e-5)
})
test('桥下穿行、起跳碰底、桥上跳跃撞顶都不会穿到另一层', () => {
  for (const y of [0, 2.12]) {
    const p = walker(10, 13, y)
    assert.ok(jump(map, p, wait))
    let high = 0
    for (let i = 0; i < 22; i++) {
      move(map, p, wait, 1 / 30)
      high = Math.max(high, elevation(p))
    }
    assert.equal(p.baseY, y)
    assert.equal(p.landings, 1)
    assert.ok(high > y && high <= (y ? 4.16 : 2) - 1.84 + 1e-6)
  }
  const p = walker(10, 15)
  for (let i = 0; i < 64; i++) move(map, p, { ...keys, side: 0, fwd: 1 }, 1 / 30)
  assert.ok(p.z < point(10, 12).z && p.baseY === 0)
})
test('护栏挡住跑动，缺口允许掉落且不瞬移，落地只响一次', () => {
  for (const i of [10, 11]) {
    const p = walker(i, 13, 2.12)
    let drop = 0
    for (let k = 0; k < 44; k++) {
      const h = elevation(p)
      move(map, p, { ...keys, side: 0, fwd: -1 }, 1 / 30)
      drop = Math.max(drop, h - elevation(p))
    }
    if (i === 10) {
      assert.ok(drop > 0 && drop < 0.32)
      assert.equal(p.baseY, 0)
      assert.equal(p.landings, 1)
    } else assert.equal(p.baseY, 2.12)
  }
})
test('相同 XZ 的桥上桥下看不见、抓不到、不能拾取，声音随楼板衰减', () => {
  const g = new Game({ level: 10 })
  const p = g.add('桥上'),
    e = g.enemy
  Object.assign(p, walker(10, 13, 2.12))
  Object.assign(e, walker(10, 13))
  assert.ok(!clear(g.map, p, e) && !visible(g.map, e, p) && !visible(g.map, p, e))
  assert.ok(!strategy(g, [p], p, 1 / 30).catch)
  assert.ok(g.map.space.acoustics(e, p) > separation(e, p) + 5)
  const bag = g.add('桥下')
  Object.assign(bag, walker(10, 13))
  p.bag[0] = 'lamp'
  casualty(g, p)
  const drop = g.state.drops[0]
  assert.equal(drop.baseY, 2.12)
  assert.ok(g.state.remains[0].parts.every((a) => a.baseY === 2.12))
  bag.yaw = Math.atan2(bag.x - drop.x, bag.z - drop.z)
  assert.equal(focusItem(g.map, bag, g.state), undefined)
  bag.baseY = 2.12
  assert.equal(focusItem(g.map, bag, g.state), drop)
})
test('上下层追踪必须走最近一边的真实楼梯，双向每一段都可走', () => {
  for (const [i, direction] of [
    [10, -1],
    [14, 1],
  ]) {
    const under = walker(i),
      over = walker(i, 13, 2.12)
    for (const [a, b] of [
      [under, over],
      [over, under],
    ]) {
      const route = path(map, a, b, true)
      assert.ok(route?.length > 3)
      assert.ok(route.some((q) => q.baseY > 0 && q.baseY < 2 && direction * (q.x - a.x) > 2))
      assert.ok(!passage(map, a, b))
      for (let j = 0; j < route.length; j++) assert.ok(passage(map, j ? route[j - 1] : a, route[j]))
    }
  }
})
test('追兵依靠最后目击位置上桥，逐帧检验脚底与净空', () => {
  const g = new Game({ level: 10 }),
    p = g.add('甲'),
    e = g.enemy
  Object.assign(p, walker(10, 13, 2.12))
  Object.assign(e, walker(10))
  rememberTarget(g, p)
  for (let i = 0; i < 550 && separation(e, p) > 0.17; i++) {
    const q = waypoint(g, g.target, 1 / 30)
    assert.ok(q)
    const distance = Math.hypot(q.x - e.x, q.z - e.z)
    const k = Math.min(1, 0.11 / distance)
    const y = e.baseY
    slideBody(g.map, e, (q.x - e.x) * k, (q.z - e.z) * k)
    assert.ok(Math.abs(y - e.baseY) < 0.08)
    assert.ok(walkable(g.map, e.x, e.z, 0.24, false, e.baseY))
  }
  assert.ok(separation(e, p) < 0.18)
})
test('单机预测回放和房主按相同输入上下楼，精度保持在毫米以内', () => {
  const server = walker(),
    client = new Prediction()
  let p = { ...server }
  for (let i = 0; i < 201; i++) {
    const k = client.input({ ...keys, step: 1 / 60, yaw: 0 }, (i * 1000) / 60)
    client.advance(map, p, k, 1 / 60)
    move(map, server, k, 1 / 60)
    p = client.receive(map, p, { ...server, frameMove: true, inputId: k.inputId }, (i * 1000) / 60, true)
    assert.ok(separation(server, p) < 0.001)
  }
})
test('楼下不能隔空拉闸，楼上按 F 马上断电，第二人同时按不会二次换货', async () => {
  const { request } = await import('../src/actions.mjs')
  const g = new Game({ level: 10, continuous: true, crossroads: true })
  const a = g.add('甲'),
    b = g.add('乙')
  g.input(a, { type: 'start', level: 10 })
  for (const p of [a, b]) g.input(p, { type: 'ready', level: 10 })
  const o = g.map.items.find((o) => o.kind === 'isolator')
  const focus = { type: 'use', level: 10, target: 'use/' + o.id }
  Object.assign(a, walker(12))
  request(g, a, focus)
  assert.equal(g.state.blackout, 0)
  const old = g.state.empty
  for (const p of [a, b]) {
    Object.assign(p, walker(12, 13, o.baseY))
    request(g, p, focus)
    p.yaw = Math.PI
    assert.equal(g.state.blackout, 12)
    assert.equal(g.state.empty, (old % 3) + 1)
  }
  assert.ok(a.gesture)
  assert.deepEqual(g.state.done, [])
})

test('楼梯下方按肩宽计算净空，松开蹲键后走出低处才站起', () => {
  const p = walker(9)
  p.x -= 1.12
  const ceiling = map.space.headroom(p.x, p.z, 0, 0.24)
  assert.ok(ceiling > 1.17 && ceiling < 1.81)
  assert.ok(walkable(map, p.x, p.z, 0.24, true, 0))
  assert.ok(!walkable(map, p.x, p.z, 0.24, false, 0))
  move(map, p, { ...wait, low: true }, 1 / 30)
  move(map, p, wait, 1 / 30)
  assert.ok(p.low)
  assert.equal(jump(map, p, wait), false)
  for (let i = 0; i < 45; i++) move(map, p, keys, 1 / 30)
  assert.ok(!p.low)
  assert.equal(p.baseY, 0)
})
