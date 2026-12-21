import { films } from '../public/films.js'
import { startWork } from '../public/workbench.js'
import { knockAt, knocking } from '../public/night.js'
import { wire } from './film-operator.mjs'
import { weights } from './weights.mjs'
import { reel, approaching } from '../public/afterimage.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { near, point, clear, sight } from '../public/levels.js'
import { nightType, knockReady, rapCount, column, incidentAt } from '../public/night.js'
import { fieldState, record } from '../public/districts.js'
import { nightTick, nightPlayer } from '../src/night.mjs'
import { environment, lose } from '../src/phenomena.mjs'

function session(level, count = 1) {
  const events = []
  const g = new Game({ level, solo: count === 1, emit: (m, id) => events.push([m, id]) })
  for (let i = 0; i < count; i++) g.add('值班员' + i)
  const p = g.players[0],
    send = (type, fields = {}, player = p) => g.input(player, { level, type, ...fields })
  send('start')
  for (const a of g.players) send('ready', {}, a)
  const stage = Math.max(
    0,
    g.map.zones.findIndex((z) => z.task.type === nightType[level]),
  )
  g.map.setStage(stage)
  g.state.stage = stage
  g.state.field = fieldState(g.map.zones[stage])
  g.reseed(62318)
  g.sleep = 1000
  g.nextOmen = 1000
  const o = g.map.items.find((a) => a.kind === 'field' && a.sector === stage && a.site === 0)
  Object.assign(p, point(o.i, o.j))
  p.yaw = Math.atan2(p.x - o.x, p.z - o.z)
  assert.equal(near(g.map, p)?.id, o.id)
  const wait = (duration, keys = {}) => {
    for (let i = 0; i < Math.ceil(30 * duration); i++) {
      send('keys', { yaw: p.yaw, ...keys })
      g.tick(1 / 30)
    }
  }
  return { g, p, o, send, wait, events, s: g.state }
}

test('Level 0 取景时必须持续对准，中断后重新计时，倒地清空进度', () => {
  const { g, p, send, wait, s } = session(0)
  wait(1.2, { focus: true })
  send('use')
  assert.deepEqual(s.field.used, [])
  wait(0.25)
  assert.equal(p.action, undefined)
  wait(0.81, { focus: true })
  send('use')
  assert.deepEqual(s.field.used, [])
  wait(1, { focus: true })
  send('use')
  assert.equal(s.field.exposed, true)
  assert.equal(s.stage, 1)
  wait(0.28)
  send('solve', { id: g.map.zones[1].sites[0].id, value: reel(s.nonce).findIndex(approaching) })
  assert.equal(s.stage, g.map.zones.findIndex((z) => z.task.type === nightType[g.idx]) + 1)
  wait(0.28, { focus: true })
  p.immune = 0
  lose(g, p, '中断')
  assert.equal(p.action, undefined)
})
test('Level 37 高水位不能锁闸，退潮后可以。急流中站直慢行可恢复呼吸', () => {
  const { g, p, s, send, wait } = session(2)
  send('use')
  assert.deepEqual(s.field.used, [])
  wait(3.1)
  assert.ok(column(g.time, 0) < 0.31)
  send('use')
  assert.equal(s.field.latched, true)
  assert.equal(s.stage, 1)
  wait(0.25)
  send('solve', { id: g.map.zones[1].sites[0].id, value: weights(s.nonce) })
  assert.equal(s.stage, g.map.zones.findIndex((z) => z.task.type === nightType[g.idx]) + 1)
  s.incident = { kind: 'undertow', at: 0, end: 11 }
  p.gait = 3
  environment(g, p, 0.9)
  assert.ok(p.strain > 0.11)
  p.gait = 2
  p.low = false
  environment(g, p, 0.9)
  assert.equal(p.strain, 0)
})
test('Level 109 曝光不能跨人、跨存档或超时显影', () => {
  const { g, p, send, wait, s } = session(4, 2)
  p.bag[0] = 'lamp'
  p.light = true
  send('use')
  assert.equal(p.action.kind, 'bleach')
  const other = g.players[1]
  Object.assign(other, { x: p.x, z: p.z, yaw: p.yaw, light: false })
  send('use', {}, other)
  assert.deepEqual(s.field.used, [])
  assert.ok(!JSON.stringify(record(g.snapshot())).includes('bleach'))
  wait(5.3)
  p.light = false
  send('use')
  assert.deepEqual(s.field.used, [])
  wait(0.25)
  send('light')
  send('use')
  wait(0.25)
  send('light')
  send('use')
  assert.equal(s.field.developed, true)
  assert.equal(s.stage, 0)
  wait(0.2)
  send('solve', { id: g.map.zones[0].sites[0].id, value: wire(s.nonce) })
  assert.equal(s.stage, g.map.zones.findIndex((z) => z.task.type === nightType[g.idx]) + 1)
})
test('Level 5 门后回声由房间种子确定，多敲一声会招来追踪，最后一敲后转身跑开仍会结算', () => {
  const { g, p, s, send, events, wait } = session(7)
  g.spareUntil = 1000
  const n = rapCount(s.nonce, 0)
  function answer(m) {
    send('use')
    assert.equal(events.at(-1)[0].count, n)
    assert.equal(events.at(-1)[1], p.id)
    wait(0.25)
    send('use')
    assert.equal(p.action.n, 0)
    wait(knockReady)
    for (let k = 0; k < m; k++) {
      send('use')
      wait(0.24)
    }
    assert.deepEqual(s.field.used, [])
    const at = { x: p.x, z: p.z, yaw: p.yaw }
    Object.assign(p, g.map.spawn, { yaw: p.yaw + Math.PI })
    wait(0.84)
    Object.assign(p, at)
  }
  answer(n + 1)
  assert.deepEqual(s.field.used, [])
  assert.ok(g.alert > 0)
  answer(n)
  assert.equal(s.stage, g.map.zones.findIndex((z) => z.task.type === nightType[g.idx]) + 1)
})
test('事件用同一房间时钟，暂停冻结，二十种事件均可抽到。实体显影前视线无墙', () => {
  for (const level of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const { g, p, send, s } = session(level)
    Object.assign(p, g.map.spawn)
    const seen = new Set()
    for (let i = 0; i < 66; i++) {
      p.yaw = (i * Math.PI) / 4
      g.time = g.nextOmen + 0.01
      nightTick(g)
      const q = incidentAt(s, g.time)
      if (!q) continue
      assert.deepEqual(g.snapshot().s.incident, q)
      assert.equal(incidentAt(s, q.end), null)
      seen.add(q.kind)
      if (['visitor', 'rounds', 'double', 'understudy'].includes(q.kind)) {
        assert.ok(clear(g.map, p, q) && sight(p, q) > 0.51)
      }
      send('pause', { value: true })
      g.tick(0.3)
      assert.equal(g.time, q.at)
      send('pause', { value: false })
    }
    assert.equal(seen.size, 2, JSON.stringify([...seen]))
  }
})
test('灯管异响时持续凝视引起跳带，旅馆熄灯不触发警报', () => {
  for (const level of [0, 7]) {
    const { g, p, s } = session(level)
    Object.assign(p, g.map.spawn, { yaw: 0, low: true, light: false, gait: 0 })
    g.time = 3
    s.incident = { kind: level === 0 ? 'double' : 'inspection', x: p.x, z: p.z - 1.25, at: 0, end: 12 }
    for (let i = 0; i < 30; i++) nightPlayer(g, p, 1 / 30)
    if (!level) assert.ok(p.splice > 0.6)
    else {
      assert.ok(g.alert <= 0)
      p.bag[0] = 'lamp'
      p.light = true
      nightPlayer(g, p, 0.1)
      assert.ok(g.alert > 1)
    }
  }
})

test('病区红灯与直视都不冻结肢团，退到臂长外能避开抓取', () => {
  const { g, p, s } = session(4)
  Object.assign(p, g.map.spawn, { immune: 0, yaw: 0, light: true, pitch: 0 })
  Object.assign(g.enemy, { x: p.x, z: p.z - 2.3, yaw: 0 })
  s.incident = { at: 0, end: 12, kind: 'codeRed', x: p.x, z: p.z - 3 }
  g.time = 3
  g.track(0.03)
  assert.equal(g.enemy.intent, 'reach')
  p.z += 0.48
  g.time += 0.46
  g.track(0.03)
  assert.equal(g.enemy.intent, 'miss')
  assert.equal(p.down, 0)
})
test('六层异常有预警、可规避，越过实体墙不会隔墙报警', () => {
  for (const [level, kind, unsafe, safe] of [
    [1, 'breaker', { gait: 2, low: false }, { low: true, gait: 1 }],
    [1, 'busbar', { gait: 3 }, { gait: 2 }],
    [3, 'pursuit', { light: true }, { light: false }],
    [3, 'carAlarm', { gait: 3 }, { gait: 2 }],
    [5, 'shelves', { gait: 2, low: false }, { gait: 1, low: true }],
    [5, 'carbon', { light: true }, { light: false }],
    [6, 'pressure', { gait: 3 }, { gait: 2 }],
    [8, 'encore', { gait: 1 }, { gait: 0 }],
    [9, 'reflection', { sonar: true, gait: 3 }, { sonar: true, gait: 1 }],
    [9, 'reply', { gait: 3 }, { gait: 1 }],
  ]) {
    const { g, p, s } = session(level)
    s.incident = { kind, x: p.x, z: p.z, at: 0, end: 9 }
    g.alert = 0
    g.time = 0.9
    Object.assign(p, unsafe)
    nightPlayer(g, p, 0.05)
    assert.equal(g.alert, 0)
    g.time = 2
    Object.assign(p, safe)
    nightPlayer(g, p, 0.05)
    assert.equal(g.alert, 0)
    Object.assign(p, unsafe)
    nightPlayer(g, p, 0.05)
    assert.ok(g.alert > 0, kind)
    g.alert = 0
    s.incident.x = p.x + 15
    if (!clear(g.map, p, s.incident)) {
      nightPlayer(g, p, 0.05)
      assert.equal(g.alert, 0)
    }
  }
  const { g, p, s } = session(6)
  s.incident = { kind: 'blowout', x: p.x, z: p.z, at: 0, end: 10 }
  g.time = 3
  p.gait = 3
  p.low = false
  p.strain = 0
  nightPlayer(g, p, 0.1)
  assert.ok(p.strain > 0)
  p.low = true
  const last = p.strain
  nightPlayer(g, p, 0.1)
  assert.equal(p.strain, last)
})

test('浮闸配重唯一解，未锁定不能越过，队友失误与重载保留旁通进度', () => {
  const { g, p, s, o, send, wait } = session(2, 2)
  const other = g.players[1]
  Object.assign(other, { x: p.x, z: p.z, yaw: p.yaw })
  const solve = (value) => send('solve', { id: o.id, value }, other)
  const right = weights(s.nonce)
  solve(right)
  assert.equal(s.stage, 1)
  wait(3.1)
  send('use')
  assert.equal(s.field.latched, true)
  const restored = new Game({ level: 2, save: record(g.snapshot()) })
  assert.equal(restored.state.field.latched, true)
  assert.equal(restored.state.nonce, s.nonce)
  for (const value of [null, [], [0, 0], [-1, 3], [1.4, 2], ['1', 2], [3, 5], [0, 1, 2]]) {
    solve(value)
    wait(0.21)
    assert.equal(s.stage, 1)
  }
  solve([...right].reverse())
  assert.ok(g.alert > 0 && s.field.latched)
  wait(0.21)
  solve(right)
  assert.equal(s.stage, 2)
  const pairs = new Set()
  for (let n = 0; n < 128; n++) pairs.add(weights(n).join(','))
  assert.equal(pairs.size, 11)
})

test('六处金属影只有一枚吻合交接单，监护仪使用该线圈的频率', () => {
  const task = new Game({ level: 4 }).map.zones[1].task
  const rates = new Set(),
    indices = new Set()
  for (let i = 0; i < 640; i++) {
    const nonce = (i * 13032571) >>> 0
    const answer = wire(nonce),
      info = films(nonce)
    const choices = info.points.filter((p) => p.turns === info.turns && p.ring === info.ring)
    assert.equal(choices.length, 1)
    assert.equal(info.points.filter((p) => p.turns === info.turns).length, 2)
    indices.add(answer)
    const a = startWork(task, 0, nonce, 4)
    assert.equal(a.bpm, info.points[answer].number)
    assert.notEqual(a.bpm, a.hz)
    assert.ok(a.hz >= 35 && a.hz <= 135)
    rates.add(a.bpm)
  }
  assert.equal(rates.size, 9)
  assert.equal(indices.size, 6)
})
test('显影后队友可以接手，夹错引来肢团，重载只保留显影状态', () => {
  const { g, p, s, o, wait, send } = session(4, 2)
  const q = g.players[1]
  Object.assign(q, { x: p.x, z: p.z, yaw: p.yaw })
  const answer = wire(s.nonce)
  const solve = (value) => send('solve', { id: o.id, value }, q)
  solve(answer)
  assert.equal(s.stage, 0)
  p.bag[0] = 'lamp'
  p.light = true
  send('use')
  wait(0.31)
  send('light')
  send('use')
  assert.equal(s.field.developed, true)
  const reload = new Game({ level: 4, save: record(g.snapshot()) })
  assert.equal(reload.state.field.developed, true)
  assert.equal(reload.state.nonce, s.nonce)
  wait(0.25)
  send('use', {}, q)
  wait(0.23)
  solve((answer + 1) % 6)
  assert.equal(s.stage, 0)
  assert.ok(g.enemy.active && g.huntTime > 0)
  wait(0.23)
  solve(answer)
  assert.equal(s.stage, 1)
})
test('同一房间门环与左右走廊的声音互斥，暂停时不偷走节拍', () => {
  const { g, send, wait, s } = session(7)
  send('use')
  wait(0.82)
  assert.ok(s.field.reply)
  const frozen = g.time
  send('pause', { value: true })
  wait(4.5)
  assert.equal(g.time, frozen)
  assert.equal(s.field.reply.at + knockReady > g.time, true)
  send('pause', { value: false })
  wait(knockReady)
  assert.ok(g.time > frozen + 3)
})
test('联机共用同一轮敲门', () => {
  const { g, p, s, send, wait } = session(7, 2)
  const q = g.players[1]
  Object.assign(q, { x: p.x, z: p.z, yaw: p.yaw })
  send('use')
  const reply = s.field.reply
  wait(0.19)
  send('use', {}, q)
  assert.equal(q.action.ready, p.action.ready)
  assert.equal(s.field.reply, reply)
  for (let k = 0; k < 200; k++) {
    const nonce = k * 10283131
    const beats = knocking(nonce, 0)
    assert.equal(beats.length, 6)
    assert.equal(beats.filter((b) => !b.side).length, rapCount(nonce, 0))
    for (const b of beats) {
      const marker = { at: 1, beats }
      const sample = knockAt(marker, b.at + 1.04)
      assert.equal(sample.side, b.side)
    }
    assert.equal(knockAt({ at: 1, beats }, knockReady + 1), null)
  }
})
