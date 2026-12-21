import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from '../public/vendor/three.module.min.js'
import { supplies } from '../public/supplies.js'
import { placeObject, supplyStands } from '../public/objects.js'
import { samples } from '../public/audio.js'
import { layout, campaign } from '../public/levels.js'
import { Threshold, through } from '../public/threshold.js'
import { approaching, crossingSound, destination } from '../public/transfer.js'

test('切出目标按当前线路解析，旧十关和独立录像保持原有终点', () => {
  campaign.order.forEach((id, n) => {
    assert.equal(destination(id, true), campaign.order[n + 1])
    assert.equal(destination(id, false), id < 9 ? id + 1 : undefined)
  })
})
test('贴近各层切出点能听到下一层的录音，远处、隔层和终点静音', () => {
  for (const id of campaign.order) {
    const m = layout(id),
      gate = m.hatch || m.exit
    const state = { continuous: true, s: { open: true } }
    const p = {
      x: gate.x + Math.sin(gate.rot || 0) * 1.35,
      z: gate.z + Math.cos(gate.rot || 0) * 1.35,
      baseY: gate.baseY || 0,
    }
    assert.equal(approaching(m, { stage: -1, done: [] }), false)
    assert.equal(crossingSound(m, p, { continuous: true, s: { stage: -1, done: [] } }), undefined)
    const cue = crossingSound(m, p, state)
    if (campaign.next(id) === undefined) {
      assert.equal(cue, undefined)
      continue
    }
    assert.ok(cue?.gain > 0, id)
    assert.equal(cue.gate, gate)
    assert.equal(readFileSync('public/audio/' + samples[cue.sample] + '.ogg').toString('ascii', 0, 4), 'OggS')
    assert.equal(crossingSound(m, { ...p, x: p.x + 20 }, state), undefined)
    assert.equal(crossingSound(m, { ...p, baseY: p.baseY + 4 }, state), undefined)
  }
})
test('探头或蹲下时，入口四个角仍贴合裁剪面，远处的灯沿视线移动', () => {
  const camera = new T.PerspectiveCamera()
  const spawn = { x: 26, z: 39, baseY: 141.28 },
    size = { w: 1.06, h: 0.425, eye: 1.64 }
  const samples = []
  for (const x of [-0.35, 0, 0.35]) {
    through(camera, spawn, { x, y: -0.45, z: 1.3 }, size, 600)
    const origin = new T.Vector3(spawn.x, spawn.baseY + size.eye, spawn.z)
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        const p = origin
          .clone()
          .add(new T.Vector3((size.w * u) / 2, (size.h * v) / 2, 0))
          .project(camera)
        assert.ok(Math.abs(p.x - u) < 1e-10 && Math.abs(p.y - v) < 1e-10)
        assert.ok(p.z < -1)
      }
    samples.push(origin.add(new T.Vector3(0, 0, -6)).project(camera).x)
  }
  assert.ok(samples[2] > samples[1] && samples[1] > samples[0])
})

class FakeWorld {
  constructor() {
    this.renderer = { domElement: {} }
    this.map = { episode: 0 }
    this.ticket = 0
  }
  async load(map, actor) {
    this.map = map
    this.actor = actor
    this.ticket++
  }
  retire() {
    this.disposed = true
  }
}
test('预读只提交一次，不能被错误层级或两个切关包重复领取', async () => {
  const portal = new Threshold(new FakeWorld(), true, 52)
  const job = portal.prepare()
  assert.equal(portal.prepare(), job)
  const staged = await job
  assert.equal(staged.actor.id, 52)
  assert.equal(await portal.take(0), null)
  assert.deepEqual(await Promise.all([portal.take(10), portal.take(10)]), [staged, null])
  portal.dispose()
  assert.ok(!staged.disposed)
})
test('切回菜单时取消待启动预读并释放尚未领取的场景', async () => {
  for (const warming of [true, false]) {
    const portal = new Threshold(new FakeWorld(), true, 52)
    const job = portal.prepare()
    const staged = warming ? null : await job
    portal.dispose()
    if (staged) assert.ok(staged.disposed)
    else assert.equal(await job, null)
    assert.equal(await portal.take(10), null)
  }
})

test('点门早于后台读带结束时，准备中的地图与正式接管的是同一份', async () => {
  const portal = new Threshold(new FakeWorld(), true, 1)
  portal.prepare()
  const map = portal.layout()
  const staged = await portal.take(portal.id)
  assert.equal(staged.map, map)
})
test('可拾取道具落在箱盖上，泳池和楼梯间不重复放置托架', () => {
  for (const id of campaign.order) {
    const map = layout(id)
    const pieces = []
    supplyStands(map, (p) => pieces.push(p))
    if (map.shaft || map.idx === 2) {
      assert.equal(pieces.length, 0)
      continue
    }
    for (const item of supplies(map)) {
      const stack = pieces.filter((p) => p.x === item.x && p.z === item.z)
      assert.ok(stack.length)
      const tops = stack.map((p) => {
        const size = new T.Vector3(0.4, 1.12, 0.35)
        placeObject(p, size)
        const box = new T.Box3(
          size.clone().multiplyScalar(-0.5),
          size.clone().multiplyScalar(0.5),
        ).applyMatrix4(p.mat)
        assert.ok(Math.abs(box.min.y - p.y) < 1e-6)
        return box.max.y
      })
      assert.ok(Math.abs(Math.max(...tops) - 0.55) < 1e-6)
    }
  }
})

test('预读中退出不会让迟到的资源接管新一局', async () => {
  const started = Promise.withResolvers()
  const finish = Promise.withResolvers()
  class SlowWorld extends FakeWorld {
    async load(map, actor) {
      await super.load(map, actor)
      started.resolve(this)
      await finish.promise
    }
  }
  const portal = new Threshold(new SlowWorld(), true, 1)
  portal.prepare()
  const handoff = portal.take(10)
  const next = await started.promise
  portal.dispose()
  finish.resolve()
  assert.equal(await handoff, null)
  assert.equal(next.disposed, true)
  assert.equal(next.ticket, 2)
  assert.ok(!portal.loaded)
})
