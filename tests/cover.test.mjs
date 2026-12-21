import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { len, clear } from '../public/levels.js'
import { crew } from '../src/team.mjs'
import { rememberTarget, investigate, straight } from '../src/search.mjs'
import { acquire, spot, intercept } from '../src/cover.mjs'
import { dazzle, towards } from '../src/perception.mjs'
import { actionTick, request } from '../src/actions.mjs'
import { crewCues, bearing } from '../public/crew-cues.js'

function scene(level = 0) {
  const g = new Game({ level })
  const p = g.add('甲'),
    q = g.add('乙'),
    e = g.enemy
  g.input(p, { type: 'start', level })
  for (const a of [p, q]) {
    g.input(a, { type: 'ready', level })
    Object.assign(a, { light: false, gait: 0, pitch: 0, immune: 0 })
  }
  g.time = 10
  g.sleep = 0
  const lane = g.map.paths.find(
    (a) => len(p, a) > 6 && len(p, a) < 10 && clear(g.map, a, p) && straight(g.map, a, p),
  )
  assert.ok(lane)
  Object.assign(e, lane, { active: true, yaw: towards(lane, p) })
  Object.assign(q, { x: p.x, z: p.z })
  for (const a of [p, q]) a.yaw = e.yaw + Math.PI
  return { g, p, q, e }
}

test('横移时提前截路，预判不写入记忆。短时遮挡沿最后方向探查，墙后不更新坐标', () => {
  const { g, p, e } = scene()
  e.intent = 'wire'
  const side = { x: Math.cos(e.yaw), z: -Math.sin(e.yaw) }
  rememberTarget(g, p)
  g.time += 1 / 30
  p.x += side.x * 0.115
  p.z += side.z * 0.115
  rememberTarget(g, p)
  const last = { ...g.target },
    plan = { dest: g.target }
  intercept(g, p, plan)
  assert.ok(len(plan.dest, last) > 0.45 && len(plan.dest, last) <= 1.52)
  assert.deepEqual(g.target, last)
  const obstacle = g.map.collision
  g.map.collision = () => true
  const blocked = { dest: g.target }
  intercept(g, p, blocked)
  assert.equal(blocked.dest, g.target)
  g.map.collision = obstacle
  Object.assign(e, last)
  p.hidden = 1
  p.x += 12
  const peek = investigate(g, 1 / 30)
  assert.ok(peek.dest && straight(g.map, e, peek.dest) && len(peek.dest, last) < 1.4)
  assert.deepEqual(g.target, last)
  g.time += 5.1
  investigate(g, 1 / 30)
  assert.equal(g.target, null)
})

test('同时发现时分开追，已有追击不因队友交叉而丢失。看不见的人不会被选为替代目标', () => {
  const { g, p, q, e } = scene()
  crew(g, 1 / 30)
  const a = g.echoes[0]
  Object.assign(a.enemy, e, { pursuing: null })
  a.sleep = 0
  crew(g, 1 / 30)
  assert.equal(e.pursuing, p.id)
  assert.equal(a.enemy.pursuing, q.id)
  assert.equal(
    acquire(a, [p, q], () => true),
    q,
  )
  assert.equal(
    acquire(a, [p, q], (x) => x === p),
    p,
  )
  assert.equal(
    acquire(a, [p, q], () => false),
    undefined,
  )
})

test('敲击要等手部动作，服务端决定声源，只转移一只追兵，不能连续刷或穿墙读出移位', () => {
  const { g, p, q, e } = scene()
  crew(g, 1 / 30)
  const a = g.echoes[0]
  Object.assign(a.enemy, e, { active: true })
  a.sleep = 0
  const msg = { type: 'knock', level: 0, x: 999, z: 999 }
  request(g, q, msg)
  assert.ok(q.gesture && !q.knock)
  g.time += 0.22
  actionTick(g, q)
  assert.ok(q.knock.drew)
  const hearer = [g, a].find((actor) => actor.brain.cover)
  assert.equal([g, a].filter((actor) => actor.brain.cover).length, 1)
  assert.equal(hearer.enemy.pursuing, q.id)
  const original = { ...q.knock }
  q.hidden = 1
  q.x += 12
  hearer.track(1 / 30)
  assert.deepEqual(hearer.target, { x: original.x, z: original.z })
  q.hidden = null
  request(g, q, msg)
  assert.ok(!q.pending)
  assert.deepEqual(q.knock, original)
  g.time += 2
  q.hidden = 1
  hearer.track(1 / 30)
  assert.equal(hearer.enemy.pursuing, p.id)
})

test('贴身扑击、蓄力攻击、光敏怪物不会被敲击打断，躲柜和倒地不能发声', () => {
  for (const i of [0, 3, 4, 5, 7, 8]) {
    const { g, p, q, e } = scene(i)
    rememberTarget(g, p)
    if (i === 0) Object.assign(p, { x: e.x, z: e.z + 0.85 })
    if (i === 3) g.brain.brake = g.time + 1
    if (i === 4) g.brain.grasp = g.time
    g.input(q, { type: 'knock', level: i })
    assert.ok(q.knock && !q.knock.drew)
    assert.equal(e.pursuing, p.id)
  }
  const { g, p } = scene()
  p.hidden = 0
  request(g, p, { type: 'knock', level: 0 })
  assert.ok(!p.pending)
  p.hidden = null
  p.down = 6
  g.input(p, { type: 'knock', level: 0 })
  assert.ok(!p.knock)
})

test('猎犬交替照灯可重叠，持续照射不会累计；白面具允许短时换人但断视后立刻恢复', () => {
  const { g, p, q, e } = scene(1)
  p.yaw = q.yaw = e.yaw
  p.light = true
  dazzle(g, [p, q])
  g.time += 0.4
  q.light = true
  dazzle(g, [p, q])
  assert.equal(e.fear, 2)
  g.time += 0.6
  dazzle(g, [q, p])
  assert.equal(e.fear, 2)
  p.light = false
  dazzle(g, [q, p])
  p.light = true
  assert.equal(dazzle(g, [p, q]), true)
  const m = scene(8)
  m.p.yaw = m.e.yaw
  m.g.track(0.033)
  assert.equal(m.e.watcher, m.p.id)
  m.p.yaw += Math.PI
  m.g.time += 0.16
  m.g.track(0.033)
  assert.equal(m.e.intent, 'curtain')
  m.q.yaw = m.e.yaw
  m.g.track(0.033)
  assert.equal(m.e.watcher, m.q.id)
  m.q.yaw += Math.PI
  m.g.time += 0.34
  m.g.track(0.033)
  assert.notEqual(m.e.intent, 'curtain')
})

test('危险标记要瞄准、无遮挡且只保留快照，倒地和追击提示转义名字并按镜头指向', () => {
  const { g, p, q, e } = scene()
  assert.equal(spot(g, p), undefined)
  p.yaw = e.yaw
  assert.equal(spot(g, p), e)
  g.input(p, { type: 'ping', level: 0 })
  const mark = g.state.pings[0]
  assert.ok(mark.danger && mark.until === g.time + 5)
  e.x += 2
  assert.notEqual(mark.x, e.x)
  g.map.occludes = () => true
  assert.equal(spot(g, p), undefined)
  q.name = '<b>乙'
  g.state.remains.push({ ...q, at: g.time })
  const lines = crewCues(g.map, p, g.snapshot())
  assert.match(lines, /&lt;b&gt;乙 遇难/)
  assert.match(lines, /目击/)
  assert.equal(bearing({ x: 0, z: 0, yaw: 0 }, { x: 2, z: 0 }), '→')
  assert.equal(bearing({ x: 0, z: 0, yaw: Math.PI / 2 }, { x: -2, z: 0 }), '↑')
})
