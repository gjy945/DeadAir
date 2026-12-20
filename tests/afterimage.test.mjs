import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { strategy } from '../src/instinct.mjs'
import { record } from '../public/districts.js'
import { point, near, flood } from '../public/levels.js'
import { reel, approaching } from '../public/afterimage.js'

function team() {
  const g = new Game()
  const p = g.add('甲'),
    q = g.add('乙')
  g.input(p, { type: 'start' })
  for (const a of [p, q]) g.input(a, { type: 'ready', level: 0 })
  g.sleep = g.nextAlarm = g.spareUntil = g.nextOmen = 10000
  const tick = (n) => {
    for (let i = 0; i < n; i++) g.tick(1 / 30)
  }
  function face(a, o) {
    Object.assign(a, point(o.i, o.j))
    a.yaw = Math.atan2(a.x - o.x, a.z - o.z)
    assert.equal(near(g.map, a)?.id, o.id)
  }
  const restore = () => new Game({ solo: true, save: structuredClone(record(g.snapshot(), p.id)) }).state
  return { g, p, q, tick, face, s: g.state, restore }
}

test('四路底片有 24 种排列，每次只有一条连续接近，单看最后一帧无法判断', () => {
  const orders = new Set()
  for (let i = 0; i < 24; i++) {
    const strips = reel(i)
    assert.equal(strips.filter(approaching).length, 1)
    assert.equal(strips.filter((t) => t[2] === 2).length, 2)
    orders.add(JSON.stringify(strips))
  }
  assert.equal(orders.size, 24)
})

test('回拨需离开分机，全队同时按下只生效一次，诱敌有时间与距离限制', () => {
  const { g, p, q, tick, face, s, restore } = team()
  const phone = g.map.items.find((o) => o.kind === 'phone' && o.n === 1)
  face(p, phone)
  request(g, p, { type: 'use', level: 0 })
  tick(25)
  assert.equal(s.redial, phone.id)
  assert.equal(restore().redial, phone.id)
  const call = { type: 'redial', level: 0, id: phone.id }
  request(g, p, call)
  tick(18)
  assert.equal(s.ringback, undefined)
  assert.equal(s.redial, phone.id)
  Object.assign(p, g.map.spawn)
  for (const a of [p, q]) request(g, a, call)
  tick(4)
  assert.equal(s.ringback, undefined)
  tick(9)
  assert.equal(s.ringback.id, phone.id)
  assert.equal(s.redial, undefined)
  assert.equal(restore().redial, undefined)
  const end = s.ringback.end
  Object.assign(g.enemy, { x: p.x + 5, z: p.z })
  g.huntTime = 8
  g.target = p
  assert.equal(strategy(g, [p], p, 1 / 30).dest, s.ringback)
  assert.equal(g.enemy.intent, 'answer')
  assert.equal(g.huntTime, 0)
  Object.assign(g.enemy, { x: p.x + 1, z: p.z })
  strategy(g, [p], p, 1 / 30)
  assert.notEqual(g.enemy.intent, 'answer')
  tick(225)
  request(g, p, call)
  tick(16)
  assert.ok(g.time > end)
  assert.ok(!(s.ringback?.end > g.time))
})

test('队友共享曝光，未拍摄不能作答，废片触发警报且可从存档继续', () => {
  const { g, p, q, tick, face, s, restore } = team()
  g.unlock()
  g.unlock()
  const o = g.map.zones[1].sites[0]
  for (const a of [p, q]) face(a, o)
  const answer = reel(s.nonce).findIndex(approaching)
  const submit = (a, value) => g.input(a, { level: 0, type: 'solve', id: o.id, value })
  submit(q, answer)
  assert.equal(s.stage, 1)
  for (let i = 0; i < 60; i++) {
    g.input(p, { level: 0, type: 'keys', yaw: p.yaw, focus: true })
    tick(1)
  }
  g.input(p, { level: 0, type: 'use' })
  assert.equal(s.field.exposed, true)
  g.input(q, { level: 0, type: 'use' })
  g.spareUntil = 0
  g.ambush = g.time + 30
  submit(q, (answer + 1) % 4)
  assert.equal(s.stage, 1)
  assert.ok(g.alert > 0 && g.enemy.active && g.huntTime > 0)
  submit(q, answer)
  assert.equal(s.stage, 1)
  const save = restore()
  assert.equal(save.field.exposed, true)
  assert.equal(save.nonce, s.nonce)
  tick(8)
  submit(q, answer)
  assert.equal(s.stage, 2)
})

test('追兵搜索遵守步数限制，不污染后续完整寻路', () => {
  const { g, p } = team()
  const full = flood(g.map, p, null, true).count
  assert.equal(flood(g.map, p, null, true, 0).count, 1)
  const next = flood(g.map, p, null, true, 1).count
  assert.ok(next > 1 && next <= 5)
  assert.ok(flood(g.map, p, null, true, 9).count < full)
  assert.equal(flood(g.map, p, null, true).count, full)
})
