import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { visible, senses, dazzle, towards } from '../src/perception.mjs'
import { clear, len, walkable } from '../public/levels.js'
import { bodyFits } from '../public/pursuit-space.js'
import { fixture, deskKind } from '../public/placement.js'

function setup(level) {
  const g = new Game({ level, solo: true }),
    p = g.add('值班员'),
    e = g.enemy
  for (const type of ['start', 'ready']) g.input(p, { type, level })
  Object.assign(g, { time: 11, sleep: 0 })
  Object.assign(p, { immune: 0, gait: 0, light: false, low: false, pitch: 0 })
  const lane = g.map.paths.find(
    (q) => len(q, p) > 6.6 && len(q, p) < 10 && clear(g.map, q, p) && bodyFits(g.map, q.x, q.z),
  )
  assert.ok(lane)
  Object.assign(e, lane, { yaw: towards(lane, p), active: true })
  p.yaw = e.yaw + Math.PI
  return { g, p, e }
}
function tick(g, n = 1) {
  for (let i = 0; i < n; i++) {
    g.time += 1 / 30
    g.track(1 / 30)
  }
}
test('普通实体在近距离背身也看不到安静玩家，身后噪音只能留下声源坐标', () => {
  for (const idx of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const { g, p, e } = setup(idx)
    Object.assign(e, { x: p.x, z: p.z + 0.62, yaw: 0 })
    p.yaw = 0
    assert.equal(senses(g, p), false, '背面 ' + idx)
    tick(g)
    assert.equal(e.cryAt, undefined)
    assert.ok(!p.down && !g.huntTime && !g.brain.grasp, '背后触发攻击 ' + idx)
  }
  const { g, p, e } = setup(0)
  e.yaw += Math.PI
  p.gait = 3
  tick(g)
  assert.equal(e.intent, 'track')
  assert.ok(g.brain.heard && !e.cryTarget)
  assert.ok(len(g.target, p) < 0.01)
})
test('十关实体视线和行走分开。桌子、椅子挡脚，墙、门、高柜挡眼睛', () => {
  let tables = 0,
    tall = 0,
    chairs = 0
  for (let idx = 0; idx < 10; idx++) {
    const { g } = setup(idx),
      map = g.map
    map.setStage(3)
    for (const q of map.obstacles) {
      const kind = fixture(idx, q.s, q.i, q.j)
      const low = deskKind(kind) || kind === 'chairs' || kind === 'sofa'
      if (!low && !['cupboard', 'files', 'library'].includes(kind)) continue
      const a = { x: q.x, z: q.z - 1.1 },
        b = { x: q.x, z: q.z + 1.1 }
      if (!walkable(map, a.x, a.z) || !walkable(map, b.x, b.z)) continue
      assert.equal(clear(map, a, b), false)
      assert.equal(bodyFits(map, q.x, q.z), false)
      assert.equal(visible(map, a, b), low, [idx, kind, q.i, q.j].join('/'))
      if (!low) tall++
      else if (deskKind(kind)) tables++
      else chairs++
    }
    const { e, p } = setup(idx)
    assert.equal(visible({ ...map, features: { intersectsDoor: () => true } }, e, p), false)
  }
  assert.ok(tables > 20 && tall > 10 && chairs > 0)
  console.log({ tables, tall, chairs })
})
test('视野丢失后沿最后的可见点追击，玩家在墙后静走不能刷新目标', () => {
  const { g, p, e } = setup(0)
  tick(g)
  const before = { ...g.target }
  const wall = g.map.paths.find((a) => len(a, e) > 8 && len(a, e) < 13 && !visible(g.map, e, a))
  Object.assign(p, wall, { gait: 1 })
  tick(g)
  assert.ok(g.huntTime && e.mode === 'hunt' && e.intent === 'track')
  assert.deepEqual(g.target, before)
  assert.equal(e.pursuing, p.id)
})
test('猎犬追光判定有方向、遮挡、间隔、逃跑与冷却。持续照射只计一次', () => {
  const { g, p, e } = setup(1)
  p.light = true
  tick(g)
  assert.ok(!e.fear)
  p.yaw = towards(e, p)
  const original = g.map.occludes
  g.map.occludes = () => true
  dazzle(g, [p])
  assert.ok(!e.fear)
  g.map.occludes = original
  tick(g, 12)
  assert.equal(e.fear, 1)
  for (let i = 2; i <= 3; i++) {
    p.light = false
    tick(g, 6)
    p.yaw = towards(e, p)
    p.light = true
    tick(g, 6)
    if (i === 2) assert.equal(e.fear, i)
  }
  assert.equal(e.intent, 'flee')
  assert.equal(e.pursuing, null)
  const d = len(e, p)
  for (let i = 0; i < 74; i++) {
    const pos = { ...e }
    tick(g)
    assert.ok(bodyFits(g.map, e.x, e.z) && len(e, pos) < 0.15)
    assert.ok(!p.down)
  }
  assert.ok(len(e, p) > d + 1, '沿通道离开')
  assert.ok(g.brain.coolUntil > g.time)
})
test('车道冲锋记住旧车道。焦纸扑向熄灯位置。白面具在对视时停下。末关不靠眼睛', () => {
  const car = setup(3)
  tick(car.g)
  assert.equal(car.e.intent, 'rev')
  const lane = { ...car.g.brain.lane }
  car.p.x += 1
  tick(car.g)
  assert.equal(car.e.intent, 'rush')
  assert.deepEqual(car.g.brain.lane, lane)
  const paper = setup(5)
  paper.p.light = true
  tick(paper.g)
  const last = { ...paper.g.target }
  paper.p.light = false
  paper.p.x += 0.6
  tick(paper.g)
  assert.equal(paper.e.intent, 'afterglow')
  assert.deepEqual(paper.g.target, last)
  const mask = setup(8)
  mask.p.yaw = mask.e.yaw
  tick(mask.g)
  assert.equal(mask.e.intent, 'curtain')
  mask.p.yaw += Math.PI
  tick(mask.g)
  assert.equal(mask.e.intent, 'mask')
  const ear = setup(9)
  ear.p.gait = 1
  tick(ear.g)
  assert.ok(!ear.g.huntTime)
  ear.p.gait = 2
  tick(ear.g, 9)
  assert.equal(ear.e.intent, 'reverb')
  assert.equal(ear.e.cryTarget, ear.p.id)
})
