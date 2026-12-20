import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { layout, levels, point, path, near, walkable, len, move, tile, flood } from '../public/levels.js'

const step = (g, n = 1) => {
  for (let j = 0; j < n; j++) g.tick(1 / 30)
}
const input = (g, p, type, data) => g.input(p, { type, level: g.idx, ...data })
const obj = (g, s) => g.map.items.find((o) => o.s === String(s))
const turn = (p, o) => Math.atan2(p.x - o.x, p.z - o.z)
function start(level = 0, n = 1) {
  const events = []
  const g = new Game({ level, solo: n === 1, emit: (ev, to) => events.push({ ...ev, to }) })
  g.events = events
  for (let i = 0; i < n; i++) g.add('队员' + i)
  input(g, g.players[0], 'start')
  for (const p of g.players) input(g, p, 'ready')
  return g
}
function face(g, p, o) {
  input(g, p, 'keys', { yaw: turn(p, o) })
  assert.equal(near(g.map, p)?.id, o.id, '未对准 ' + o.label)
}
function at(g, p, s) {
  const o = obj(g, s)
  Object.assign(p, point(o.i, o.j))
  face(g, p, o)
  return o
}
test('十张地图封闭且所有可行走格子和设备均能到达', () => {
  assert.equal(levels.length, 10)
  for (let i = 0; i < 10; i++) {
    const m = layout(i)
    assert.ok(m.grid.every((r) => r.length === m.w && r.startsWith('#') && r.endsWith('#')))
    assert.ok([m.grid.at(-1), m.grid[0]].every((r) => /^#+$/.test(r)))
    assert.equal(m.items.filter((o) => o.n).length, m.l.labels.length)
    assert.ok(m.items.some((o) => o.s === 'D') && m.exit && m.spawn)
    m.features.setDoors(m.features.doors.map((d) => d.number))
    const { count, seen, epoch } = flood(m, m.spawn)
    assert.equal(count, m.paths.length, '可达地块总数 ' + m.l.title)
    for (const p of m.paths) {
      assert.equal(seen[p.j * m.w + p.i], epoch, '不可达 ' + m.idx + ':' + p.i + ',' + p.j)
      assert.ok(walkable(m, p.x, p.z))
    }
    for (const o of m.items) {
      const p = point(o.i, o.j)
      p.yaw = turn(p, o)
      assert.equal(near(m, p)?.id, o.id)
    }
  }
})
test('未接听时出口上锁，密柜可躲避和退出，暂停冻结模拟', () => {
  const g = start(),
    p = g.players[0]
  at(g, p, 'G')
  input(g, p, 'use')
  assert.equal(g.events.at(-1).sfx, 'lock')
  step(g, 7)
  at(g, p, 'H')
  input(g, p, 'use')
  assert.notEqual(p.hidden, null)
  const x = p.x,
    z = p.z
  input(g, p, 'keys', { fwd: 1, run: true })
  step(g, 30)
  assert.deepEqual([p.x, p.z], [x, z])
  input(g, p, 'use')
  assert.equal(p.hidden, null)
  const t = g.time
  input(g, p, 'pause', { value: true })
  step(g, 90)
  assert.equal(g.time, t)
})
test('倒计时到期和错序会复位，解锁前允许重试', () => {
  const g = start(6),
    p = g.players[0]
  g.sleep = 1000
  at(g, p, 1)
  input(g, p, 'use')
  assert.equal(g.state.deadline, 90)
  step(g, 2701)
  assert.equal(g.state.done.length, 0)
  assert.equal(g.state.deadline, 0)
  g.begin(2)
  input(g, p, 'ready')
  at(g, p, 2)
  input(g, p, 'use')
  step(g, 6)
  at(g, p, 3)
  input(g, p, 'use')
  assert.equal(g.state.done.length, 0)
  assert.ok(g.state.warning > 0)
})
test('飞蛾追光、肢团伸臂、靠近捕获、队友救援和自动恢复', () => {
  const g = start(7, 2),
    [p, q] = g.players
  g.sleep = 0
  p.immune = 0
  q.immune = 0
  Object.assign(g.enemy, { x: p.x + 6, z: p.z })
  input(g, p, 'pick', { pick: 0 })
  input(g, p, 'item')
  step(g)
  assert.equal(g.enemy.mode, 'hunt')
  g.begin(4)
  input(g, p, 'ready')
  input(g, q, 'ready')
  g.sleep = 0
  p.immune = 0
  q.immune = 0
  Object.assign(g.enemy, { x: p.x, z: p.z - 1.1 })
  step(g)
  assert.equal(g.enemy.intent, 'reach')
  input(g, p, 'keys', { yaw: Math.PI })
  input(g, q, 'keys', { yaw: Math.PI })
  step(g, 15)
  assert.ok(p.down > 0)
  assert.equal(g.deaths, 1)
  input(g, q, 'use')
  assert.equal(p.down, 0)
  assert.ok(p.immune)
  g.drop(q.id)
  g.sleep = 0
  p.immune = 0
  Object.assign(g.enemy, { x: p.x, z: p.z - 0.3 })
  step(g, 15)
  assert.ok(p.down > 0)
  step(g, 130)
  assert.equal(p.down, 0)
  assert.ok(len(g.map.spawn, p) < 1)
})
test('房主移交、满员、掉线不阻塞出口和重新集结', () => {
  const g = start(0, 4)
  assert.equal(g.add('第五人'), null)
  g.drop(g.host)
  assert.equal(g.host, 2)
  g.players[0].out = g.players[1].out = true
  g.drop(4)
  assert.equal(g.idx, 1)
  assert.ok(g.players.every((p) => !p.ready && !p.out))
})
test('不能穿墙或越过交互距离，冲刺有体力限制', () => {
  const g = start(),
    p = g.players[0]
  input(g, p, 'solve', { id: 0, value: '0000' })
  assert.equal(g.state.done.length, 0)
  for (let k = 0; k < 355; k++) move(g.map, p, { fwd: -1, side: 0, run: true, low: false }, 1 / 30)
  assert.equal(tile(p.z), g.map.spawn.j)
  assert.ok(p.tired)
})
