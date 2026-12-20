import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, point } from '../public/levels.js'
import { orderText } from '../public/notices.js'
import { fieldState, record } from '../public/districts.js'
import { startWork } from '../public/workbench.js'
import { controlsByFamily } from '../public/bench-view.js'
import { Game } from '../src/game.mjs'
import { audit } from './panels.mjs'
import { choose } from './operator.mjs'
test('十层八十个分区均有独立交班单、设备地址、输入法和本层规则，旧八类分线均已退出流程', () => {
  const unique = new Set(),
    families = new Set()
  let installed = 0,
    physical = 0
  for (let i = 0; i < 10; i++) {
    const m = layout(i)
    const these = new Set()
    for (const z of m.zones) {
      const task = z.task
      const instructions = orderText(m, z.no)
      assert.equal(instructions.length, 2)
      assert.ok(instructions.every((s) => s.length > 7 && !/undefined|NaN/.test(s)))
      assert.ok(!['order', 'cross', 'silent', 'dial', 'code', 'load', 'echo', 'relay'].includes(task.type))
      assert.ok(!unique.has(task.type))
      unique.add(task.type)
      if (!task.family) {
        physical++
        continue
      }
      these.add(task.family)
      for (const station of z.sites) {
        const a = startWork(task, station.site, 7361, 0)
        const first = choose(task, a, 1.23)
        if (first) assert.ok(controlsByFamily[task.family].includes(first))
        assert.equal(task.labels[station.site], station.label)
        assert.deepEqual(a, startWork(task, station.site, 7361, 0))
        installed++
      }
    }
    assert.equal(these.size, 1)
    for (const f of these) families.add(f)
  }
  assert.equal(unique.size, 80)
  assert.equal(families.size, 10)
  assert.equal(physical, 4)
  assert.equal(installed, 238)
})
test('按可见盘面独立推导并逐键操作十种设备，两组种子覆盖全部 238 台', () => {
  const counts = audit(2, false)
  assert.equal(Object.keys(counts).length, 10)
  assert.equal(
    Object.values(counts).reduce((a, b) => a + b, 0),
    476,
  )
})
test('协作接手、避免隔墙远程提交，落后的按键不能干扰已经完成的仪器', () => {
  const g = new Game({ level: 0 })
  const p = g.add('甲'),
    q = g.add('乙')
  g.input(p, { type: 'start' })
  for (const a of [p, q]) g.input(a, { type: 'ready', level: 0 })
  g.map.setStage(0)
  g.state.stage = 0
  g.state.field = fieldState()
  const z = g.map.zones[0],
    o = z.sites[0]
  function place(w) {
    Object.assign(w, point(o.i, o.j))
    w.yaw = Math.atan2(w.x - o.x, w.z - o.z)
  }
  function press(w, value) {
    g.time += 0.23
    g.input(w, { type: value ? 'solve' : 'use', level: 0, id: o.id, value })
  }
  place(p)
  press(p)
  const a = g.state.field.work[0]
  const before = structuredClone(a)
  press(q, 'fire')
  assert.deepEqual(a, before)
  press(p, 'wrong')
  assert.deepEqual(a, before)
  press(p, 'fire')
  assert.equal(g.state.field.used.length, 0)
  assert.ok(g.alert > 0)
  press(p, choose(z.task, a, 0))
  place(q)
  for (let i = 0; i < 12 && !g.state.field.used.length; i++) press(q, choose(z.task, a, g.time))
  assert.deepEqual(g.state.field.used, [0])
  press(p, 'left')
  assert.equal(g.state.field.work[0], undefined)
  const save = record(g.snapshot())
  assert.equal(save.rev, 3)
  assert.deepEqual(save.field, { used: [0] })
  assert.deepEqual(new Game({ level: 0, save }).state.field, fieldStateWith(0))
})
function fieldStateWith(k) {
  return { ...fieldState(), used: [k] }
}
