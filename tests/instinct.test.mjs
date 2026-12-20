import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { clear, len, walkable } from '../public/levels.js'
import { echoFoot } from '../public/night.js'
import { senses } from '../src/instinct.mjs'
import { crew, pulse } from '../src/team.mjs'
import { traces } from '../src/traces.mjs'

function room(level, count = 1) {
  const g = new Game({ level, solo: count === 1 })
  for (let i = 0; i < count; i++) g.add('测试' + i)
  const p = g.players[0],
    e = g.enemy
  g.input(p, { type: 'start', level })
  for (const a of g.players) {
    g.input(a, { type: 'ready', level })
    Object.assign(a, { immune: 0, light: false, gait: 0, low: false, pitch: 0 })
  }
  g.sleep = 0
  g.time = 10
  g.nextOmen = 1000
  const q = g.map.paths.find(
    (q) => len(q, p) > 6.6 && len(q, p) < 10 && clear(g.map, q, p) && walkable(g.map, q.x, q.z),
  )
  assert.ok(q, 'open lane ' + level)
  Object.assign(e, q, { active: true, yaw: Math.atan2(p.x - q.x, p.z - q.z) })
  p.yaw = e.yaw
  return { g, p, e }
}
function tick(g, n = 1) {
  for (let k = 0; k < n; k++) {
    g.time += 1 / 30
    g.track(1 / 30)
  }
}
test('发电站猎犬短暂退缩后恢复追击，不能无限凝视', () => {
  const { g, e, p } = room(1)
  const before = len(e, p)
  tick(g, 25)
  assert.equal(e.intent, 'flinch')
  assert.ok(len(e, p) > before)
  tick(g, 44)
  assert.equal(e.intent, 'gallop')
})
test('笑魇被光吸引，安静慢退不攻击。奔跑或电闸巨响会触发追逐', () => {
  const { g, e, p } = room(6)
  p.light = true
  p.yaw += Math.PI
  tick(g)
  assert.equal(e.intent, 'drawn')
  p.yaw -= Math.PI
  p.light = false
  p.gait = 1
  tick(g)
  assert.equal(e.intent, 'watch')
  p.gait = 3
  tick(g)
  assert.equal(e.intent, 'chase')
  p.gait = 0
  g.alert = 1
  g.time += 7
  tick(g)
  assert.equal(e.mode, 'hunt')
})
test('旅馆蛾群追光，转移光源可分散，短暂擦身不会立刻倒地', () => {
  const { g, e, p } = room(7)
  assert.ok(!senses(g, p))
  p.light = true
  tick(g)
  assert.equal(e.intent, 'flock')
  p.light = false
  p.yaw += 0.12
  pulse(g, p)
  tick(g)
  assert.equal(e.intent, 'lure')
  assert.ok(clear(g.map, p, g.state.beacon))
  Object.assign(e, { x: p.x, z: p.z - 0.91 })
  tick(g, 14)
  assert.equal(e.intent, 'swarm')
  assert.equal(p.down, 0)
  tick(g, 17)
  assert.ok(p.down > 0)
})
test('探索足迹使用房间时钟，末步停在玩家身后。分身与水波跟随延迟步速', () => {
  for (const level of [0, 2]) {
    const { g, p, e } = room(level)
    e.active = false
    g.nextTrace = 0
    const x = p.x,
      z = p.z
    for (let i = 0; i <= 8; i++) {
      p.x = x + ((e.x - x) * i) / 9
      p.z = z + ((e.z - z) * i) / 9
      p.gait = 3
      g.time += 0.25
      traces(g)
    }
    p.gait = 0
    g.time += 0.44
    traces(g)
    const a = g.snapshot().s.after
    assert.ok(a?.path.length >= 5)
    assert.equal(echoFoot(a, a.at - 0.01), null)
    assert.ok(len(p, echoFoot(a, a.end - 0.05)) > 0.6)
    assert.equal(echoFoot(a, a.end), null)
    g.state.incident = {
      x,
      z,
      kind: level ? 'undertow' : 'double',
      subject: p.id,
      at: g.time - 1,
      end: g.time + 8,
      yaw: Math.atan2(p.x - x, p.z - z),
    }
    const q = g.state.incident
    g.time += 0.04
    traces(g)
    if (level === 0) assert.equal(q.mimic, 3)
    else assert.ok(q.rippleTime > 0.06)
    g.time += 0.63
    traces(g)
    if (level === 0) assert.equal(q.mimic, 0)
    else assert.ok(q.rippleTime < 0.13)
    g.time = a.end + 0.05
    traces(g)
    assert.equal(g.state.after, undefined)
  }
})
test('多人追逐分别记录目标和伸臂状态，快照不广播后台轨迹', () => {
  const { g } = room(4, 4)
  crew(g, 1 / 30)
  const all = [g, ...g.echoes]
  assert.equal(new Set(all.map((a) => a.brain)).size, 4)
  assert.equal(new Set(all.map((a) => a.focus)).size, 4)
  assert.doesNotMatch(JSON.stringify(g.snapshot()), /"(brain|history|lane|traces)"/)
})

test('溺影锁定旧水花，收紧水纹后沿原线冲刺，横向避让留出喘息时间', () => {
  const { g, e, p } = room(2)
  const q = { x: p.x, z: p.z }
  const start = { x: e.x, z: e.z }
  p.gait = 3
  tick(g, 1)
  assert.equal(e.intent, 'submerge')
  const dx = p.x - e.x,
    dz = p.z - e.z,
    dist = Math.hypot(dx, dz)
  const side = [1, -1]
    .map((k) => ({ x: p.x + (k * dz * 2) / dist, z: p.z - (k * dx * 2) / dist }))
    .find((a) => walkable(g.map, a.x, a.z) && clear(g.map, p, a))
  assert.ok(side, '起点横移空间')
  Object.assign(p, side)
  tick(g, 20)
  assert.equal(len(e, start), 0)
  assert.equal(g.brain.dive.x, q.x)
  assert.equal(g.brain.dive.z, q.z)
  tick(g, 13)
  assert.equal(e.intent, 'breach')
  assert.ok(len(e, q) < dist)
  tick(g, 40)
  assert.equal(e.intent, 'surface')
  assert.ok(len(e, q) < 0.25)
  assert.ok(!p.down)
})
test('溺影能扑中原地的跑者，隔墙的水花不能锁定', () => {
  const { g, e, p } = room(2)
  const start = { x: p.x, z: p.z }
  const behind = g.map.paths.find(
    (a) => len(e, a) > 4.4 && len(e, a) < 10 && walkable(g.map, a.x, a.z) && !clear(g.map, e, a),
  )
  assert.ok(behind)
  Object.assign(p, behind, { gait: 3 })
  tick(g, 1)
  assert.notEqual(e.intent, 'submerge')
  Object.assign(p, start)
  tick(g, 1)
  assert.equal(e.intent, 'submerge')
  for (let k = 0; k < 75 && !p.down; k++) tick(g)
  assert.ok(p.down)
})

test('十层警报只记录声源，独自藏起后追到旧位置、搜索三至五秒并沿路离开', () => {
  for (let i = 0; i < 10; i++) {
    const { g, p, e } = room(i)
    const original = { ...e }
    const last = { x: p.x, z: p.z }
    g.alarm(p, true)
    assert.equal(len(e, original), 0)
    p.hidden = 1
    p.x += 30
    let arrival, departure
    for (let step = 0; step < 720; step++) {
      const before = { ...e }
      tick(g)
      assert.ok(len(e, before) < 0.21, '不允许跳点 ' + i)
      if (!arrival && g.brain.inspectUntil) {
        arrival = g.time
        assert.ok(len(e, last) < 0.83, '抵达最后的声源 ' + i)
      }
      if (arrival && !departure && !g.huntTime) {
        departure = g.time
        assert.ok(departure - arrival >= 3 && departure - arrival <= 5.04)
        assert.equal(e.pursuing, null)
        assert.equal(g.target, null)
      }
      if (departure && g.time - departure >= 7) break
    }
    assert.ok(arrival && departure, '没有结束搜查 ' + i)
    assert.ok(len(e, last) > 5, '仍在守点 ' + i)
  }
})
test('看到目标后才发出一声警叫，重新发现时取消原地搜索，旧位置不跟随藏匿者', () => {
  const { g, p, e } = room(0)
  p.gait = 3
  tick(g)
  assert.equal(e.cryTarget, p.id)
  const first = e.cryAt
  tick(g, 4)
  assert.equal(e.cryAt, first)
  p.hidden = 3
  const last = { ...g.target }
  p.z += 3
  for (let k = 0; k < 150 && !g.brain.inspectUntil; k++) tick(g)
  assert.ok(g.brain.inspectUntil && len(e, last) < 0.8)
  assert.deepEqual(g.target, last)
  tick(g, 155)
  assert.equal(g.target, null)
  Object.assign(p, last, { hidden: null, gait: 3 })
  e.yaw = Math.atan2(p.x - e.x, p.z - e.z)
  tick(g)
  assert.ok(e.cryAt > first)
  assert.equal(e.pursuing, p.id)
  assert.ok(!g.brain.inspectUntil)
})
test('旧警报不会把远处实体移到近处，十层均服从每步最大位移', () => {
  for (let i = 0; i < 10; i++) {
    const { g, p, e } = room(i)
    const far = g.map.paths.find((q) => len(p, q) > 32 && !g.map.wall(q.i, q.j))
    assert.ok(far)
    Object.assign(e, far, { active: false })
    const origin = { ...e }
    g.alarm(p, true)
    assert.equal(len(e, origin), 0)
    tick(g)
    assert.ok(len(e, origin) < 0.21)
    assert.equal(e.cryAt, undefined)
  }
})

test('多人捕获后先走开，救援者靠近不会立刻受到同一只追兵的第二次扑击', () => {
  const { g, e, p } = room(0, 2)
  const q = g.players[1]
  Object.assign(e, { x: p.x, z: p.z - 0.45, yaw: 0 })
  Object.assign(q, { x: p.x + 0.64, z: p.z })
  tick(g)
  assert.ok(p.down && g.brain.withdraw)
  const at = { ...e }
  g.input(q, { type: 'use', rescue: p.id, level: 0 })
  assert.equal(p.down, 0)
  for (let i = 0; i < 160; i++) {
    const prev = { ...e }
    tick(g)
    assert.equal(q.down, 0)
    assert.ok(len(e, prev) < 0.15)
  }
  assert.ok(len(e, at) > 3)
  tick(g, 155)
  assert.equal(g.brain.withdraw, null)
})

test('线影和猎犬看到正面目标的首个模拟步就开口并直追，不等旧路或叫声结束', () => {
  for (const level of [0, 1]) {
    const { g, p, e } = room(level)
    p.yaw += Math.PI
    g.spareUntil = g.time + 50
    g.rest.set(p.id, g.time + 20)
    g.route = [{ x: e.x + 1, z: e.z + 2 }]
    g.repath = 1
    const old = { ...e }
    tick(g)
    assert.equal(e.mode, 'hunt')
    assert.equal(e.cryAt, g.time)
    assert.equal(e.cryTarget, p.id)
    assert.ok(len(e, p) < len(old, p))
    assert.ok(Math.abs(len(e, p) + len(old, e) - len(old, p)) < 0.00001)
  }
})
