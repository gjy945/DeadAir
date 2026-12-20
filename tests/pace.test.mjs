import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../public/vendor/three.module.min.js'
import { fauna } from '../public/fauna.js'
import { Game } from '../src/game.mjs'
import { comfortable, endPursuit, startBench } from '../src/pace.mjs'
import { operate } from '../src/workbench.mjs'
import { choose } from './operator.mjs'
import { clear, point } from '../public/levels.js'
import { nightTick } from '../src/night.mjs'
import { signals } from '../src/phenomena.mjs'

function fixture(level) {
  const g = new Game({ level, solo: true })
  const p = g.add('值班员')
  for (const type of ['start', 'ready']) g.input(p, { type, level })
  g.state.stage = 2
  g.map.setStage(2)
  g.time = 8
  p.immune = 0
  return { g, p, e: g.enemy }
}

test('历史版本对照 · 四种实体有不同网格、关节与运动，渲染过程中所有顶点和骨骼矩阵保持有限', () => {
  const kinds = new Set(),
    counts = new Set()
  for (const [level, intent] of [
    [1, 'howl'],
    [4, 'reach'],
    [6, 'chase'],
    [7, 'swarm'],
  ]) {
    const actor = fauna(level, new Proxy({}, { get: (o, k) => (o[k] ??= new T.Texture()) }))
    const { root } = actor
    kinds.add(root.userData.species)
    let vertices = 0
    root.traverse((o) => {
      if (o.geometry) {
        const pos = o.geometry.attributes.position
        vertices += pos.count
        assert.ok(pos.array.every(Number.isFinite))
        assert.ok(o.geometry.attributes.normal.array.every(Number.isFinite))
      }
    })
    assert.ok(vertices > 5000)
    counts.add(vertices)
    for (let i = 0; i < 72; i++) {
      actor.update({ x: i * 0.074, z: 0.5, reach: i / 71, impact: i > 62, intent }, i / 30, 1 / 30)
      root.updateMatrixWorld()
      root.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
    }
  }
  assert.equal(kinds.size, 4)
  assert.equal(counts.size, 4)
})
test('首开台读题、脱离追兵与近距离例外，不能反复开台刷安全时间', () => {
  const { g, p, e } = fixture(4)
  Object.assign(e, { x: p.x, z: p.z - 7, active: true, mode: 'walk' })
  const o = g.map.zones[2].sites[0]
  startBench(g, p, o)
  assert.ok(comfortable(g, p))
  g.time += 11
  startBench(g, p, o)
  g.time += 1.1
  assert.ok(!comfortable(g, p))
  e.mode = 'hunt'
  assert.ok(clear(g.map, p, e))
  startBench(g, p, g.map.zones[1].sites[0])
  assert.ok(!comfortable(g, p))
  g.brain.hunted = p.id
  endPursuit(g)
  assert.ok(comfortable(g, p))
  e.mode = 'walk'
  g.nextOmen = 0
  nightTick(g)
  assert.equal(g.state.incident, undefined)
  e.z = p.z - 1
  assert.ok(!comfortable(g, p))
  e.z -= 6
  p.gait = 3
  assert.ok(!comfortable(g, p))
  p.gait = 0
  g.time += 20.01
  assert.ok(!comfortable(g, p))
})
test('工作台留在房间内，离开后沿用上一步，继续解到完成', () => {
  const { g, p } = fixture(1)
  const zone = g.map.zones[2],
    o = zone.sites[0]
  Object.assign(p, point(o.i, o.j))
  operate(g, p, o)
  const task = zone.task,
    work = g.state.field.work[0]
  g.time += 1
  operate(g, p, o, choose(task, work, g.time))
  const saved = structuredClone(work)
  g.time += 24
  operate(g, p, o)
  assert.deepEqual(g.state.field.work[0], saved)
  let complete = false
  for (let i = 0; i < 140 && !complete; i++) {
    g.time += 0.3
    const key = choose(task, work, g.time)
    if (key) complete = operate(g, p, o, key)
  }
  assert.ok(complete)
})
test('六种新增追兵均有独立模型，在现有场景事件之外可以进入追击', () => {
  for (const level of [0, 2, 3, 5, 8, 9]) {
    const { g } = fixture(level)
    for (let stage = -1; stage <= 3; stage++) {
      g.state.stage = stage
      assert.equal(signals(g), true)
      assert.equal(g.enemy.active, false)
    }
    assert.ok(fauna(level, new Proxy({}, { get: () => null })).root.children.length > 0)
  }
})
