import { plugs } from './plug.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { supplies, focusItem } from '../public/supplies.js'
import { move, point } from '../public/levels.js'
import { record } from '../public/districts.js'
import { sequence } from '../public/story.js'
import { lose } from '../src/phenomena.mjs'

function room(n = 1, level = 0) {
  const g = new Game({ solo: n === 1, level })
  for (let i = 0; i < n; i++) g.add('值班员' + i)
  const [p, q, r] = g.players
  g.input(p, { type: 'start' })
  for (const person of g.players) g.input(person, { type: 'ready', level })
  const doIt = (type, other = {}) => request(g, p, { type, level, ...other })
  const tick = (frames) => {
    for (let i = 0; i < frames; i++) g.tick(1 / 30)
  }
  return { g, p, q, r, doIt, tick }
}
test('空手开局，按下即拾取，优先前三格，换位、切换、消费与读档一致', () => {
  const { g, p, tick, doIt } = room()
  const pick = (o) => {
    p.yaw = Math.atan2(p.x - o.x, p.z - o.z)
    assert.equal(focusItem(g.map, p, g.state).id, o.id)
    doIt('pick', { pick: o.id })
    tick(22)
  }
  assert.ok(p.bag.every((k) => !k))
  doIt('light')
  assert.equal(p.light, false)
  const list = supplies(g.map)
  doIt('pick', { pick: 0 })
  assert.equal(p.bag[0], 'lamp')
  assert.equal(p.gesture.kind, 'pick')
  assert.equal(p.gesture.duration, 0.62)
  p.yaw = Math.PI
  tick(20)
  assert.equal(p.bag[0], 'lamp')
  for (const o of list.slice(1, 4)) pick(o)
  assert.deepEqual(p.bag.slice(0, 4), ['lamp', 'water', 'bar', 'clicker'])
  doIt('item')
  tick(10)
  assert.ok(p.light)
  doIt('slot', { slot: 1 })
  tick(12)
  assert.ok(!p.light)
  doIt('item')
  tick(12)
  assert.equal(p.bag[1], 'water')
  tick(28)
  assert.equal(p.bag[1], null)
  pick(list[4])
  assert.equal(p.bag[1], 'flare')
  doIt('swap', { from: 0, to: 3 })
  assert.equal(p.bag[0], 'clicker')
  const saved = record(g.snapshot()),
    copy = new Game({ save: saved, solo: true }).add('继续')
  assert.deepEqual(copy.bag, p.bag)
  assert.equal(copy.slot, p.slot)
  assert.equal(copy.taken, p.taken)
})
test('空中保留冲刺速度，跳跃不能叠加，交替冲刺回体，追逐解除后恢复消耗', () => {
  const { g, p, tick, doIt } = room()
  doIt('keys', { run: true, fwd: 1, yaw: 0 })
  tick(10)
  const start = p.stamina
  doIt('jump')
  tick(3)
  doIt('jump')
  assert.ok(p.stamina > start && p.lift > 0 && p.jumps === 1)
  tick(21)
  assert.equal(p.lift, 0)
  assert.equal(p.landings, 1)
  const run = { run: true, fwd: 1, side: 0 }
  p.chased = true
  p.tired = true
  for (let i = 0; i < 500; i++) move(g.map, p, run, 1 / 30)
  assert.equal(p.stamina, 1)
  assert.equal(p.gait, 3)
  p.chased = false
  move(g.map, p, run, 0.1)
  assert.ok(p.stamina < 1)
})
test('遇袭立即死亡观战，不能操作，幸存者离开时全队换层', () => {
  const { g, p, q, tick, doIt } = room(2)
  p.immune = 0
  g.sleep = 1000
  g.nextAlarm = 1000
  lose(g, p, '测试')
  assert.ok(!p.down && p.out && p.spectator)
  tick(425)
  assert.ok(p.spectator && p.out && !q.out)
  doIt('jump')
  doIt('pick', { pick: 0 })
  tick(15)
  assert.ok(!p.lift && !p.bag[0])
  q.out = true
  g.finishFloor()
  assert.equal(g.idx, 1)
  assert.ok(!p.out && !p.spectator)
})
test('全员倒下从安全点重新出发，最后一位幸存者掉线也能恢复', () => {
  const { g, p, q, tick } = room(2)
  p.immune = q.immune = 0
  lose(g, p, '测试')
  lose(g, q, '测试')
  tick(101)
  assert.ok(!p.down && !q.down && p.immune > 0)
  p.immune = 0
  g.sleep = g.nextAlarm = 1000
  lose(g, p, '测试')
  tick(425)
  assert.ok(p.spectator)
  g.drop(q.id)
  tick(101)
  assert.ok(!p.spectator && !p.out)
})
test('查线谜题顺序跨局变化，错接引来追兵，正确接完进入证件快照室', () => {
  const { g, p, doIt, tick } = room()
  g.unlock()
  const order = sequence(g.state.nonce)
  const use = (i) => {
    const o = g.map.zones[0].sites[i]
    Object.assign(p, point(o.i, o.j))
    p.yaw = Math.atan2(p.x - o.x, p.z - o.z)
    doIt('use')
    tick(25)
  }
  use(order[1])
  assert.equal(g.state.field.used.length, 0)
  assert.ok(g.enemy.active)
  for (const i of order) use(i)
  assert.deepEqual(g.state.field.plugs, [])
  const o = g.map.zones[0].sites[order[2]]
  for (const value of [...plugs(g.state.nonce), 5]) {
    doIt('solve', { id: o.id, value })
    tick(7)
  }
  assert.equal(g.state.stage, 1)
  assert.equal(g.map.zones[1].task.type, 'negative')
})
test('每层有三种不同的操作，首次警报锁定目标且不会移动玩家视角', () => {
  for (let i = 0; i < 10; i++) {
    const { g, p, tick } = room(1, i)
    const methods = g.map.zones.map((z) => z.task.family || z.task.type)
    assert.equal(new Set(methods).size, 3)
    p.immune = 0
    const { x, z, yaw, pitch } = p
    g.alarm(p)
    tick(1)
    assert.ok(g.enemy.active)
    assert.equal(g.enemy.pursuing, p.id)
    assert.deepEqual([p.x, p.z, p.yaw, p.pitch], [x, z, yaw, pitch])
  }
})

test('十层的四个出生位都能平视拾取手电，低头可选脚边的物品', () => {
  for (let i = 0; i < 10; i++) {
    const { g } = room(4, i)
    for (const p of g.players)
      assert.equal(focusItem(g.map, p, g.state)?.kind, 'lamp', '层序 ' + i + ' 席位 ' + p.id)
    if (i === 5) {
      const p = g.players[2]
      p.pitch = -0.95
      assert.equal(focusItem(g.map, p, g.state)?.kind, 'bar')
    }
  }
})

test('Level 0 向新柱廊投发条鸟，投掷不能穿柱，追兵沿通道接近落点', () => {
  const { g, p, tick, doIt } = room()
  const { map, enemy: e } = g
  const column = point(7, 10)
  Object.assign(p, point(7, 11), { yaw: 0, immune: 0 })
  p.bag[0] = 'clicker'
  g.sleep = 999
  doIt('item')
  tick(24)
  const toy = g.state.rattle
  assert.ok(toy && toy.z > column.z + 0.635 && toy.z < p.z)
  assert.equal(p.bag[0], null)
  Object.assign(p, map.spawn)
  Object.assign(e, point(6, 9), { active: true })
  let close = false
  for (let n = 0; n < 190; n++) {
    const start = { ...e }
    g.time += 1 / 30
    g.track(1 / 30)
    assert.equal(e.intent, 'distracted')
    assert.ok(!map.collision(e.x, e.z))
    assert.ok(Math.hypot(start.x - e.x, start.z - e.z) < 0.15)
    if (Math.hypot(toy.x - e.x, toy.z - e.z) < 0.81) {
      close = true
      break
    }
  }
  assert.ok(close)
})
