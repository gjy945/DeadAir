import test from 'node:test'
import assert from 'node:assert/strict'
import { Footing, impact } from '../public/footing.js'
import { fieldSamples } from '../public/field-samples.js'
import { pursue } from '../public/cries.js'
import { Prediction } from '../public/prediction.js'
import { Sound } from '../public/audio.js'
import { straight, waypoint } from '../src/search.mjs'
import { point, len } from '../public/levels.js'

test('顶墙跑、校正位置、空中和原地不产生脚步，同一队友快照只触发一次', () => {
  const f = new Footing(),
    prediction = new Prediction()
  const q = { id: 1, x: 3, z: 3, yaw: 0, stamina: 1, gait: 3 }
  const map = { idx: 0, collision: () => true, nearby: () => [] }
  for (let i = 0; i < 30; i++) {
    const travel = prediction.advance(map, q, { fwd: 1, side: 0, run: true }, 1 / 30)
    assert.equal(travel, 0)
    assert.ok(!f.sample(q, i, travel))
  }
  prediction.dx = 0.5
  map.collision = () => false
  assert.equal(prediction.advance(map, q, { fwd: 0, side: 0 }, 1 / 30), 0)
  assert.ok(q.x > 3)
  q.gait = 3
  assert.ok(!f.sample(q, 31, 0.7))
  assert.ok(f.sample(q, 32, 0.7))
  assert.ok(!f.sample(q, 33, 0))
  q.lift = 0.5
  for (let i = 34; i < 60; i++) assert.ok(!f.sample(q, i, 0.2))
  const peer = { id: 2, x: 1, z: 1, gait: 2 }
  assert.ok(!f.sample(peer, 1))
  peer.x += 0.9
  assert.ok(f.sample(peer, 2))
  assert.ok(!f.sample(peer, 2))
  peer.x += 8
  assert.ok(!f.sample(peer, 3))
})
test('停下后的残影只发一次摩擦与低语，不会续播奔跑录音', () => {
  const a = new Sound({}),
    log = []
  Object.assign(a, {
    ctx: { currentTime: 0 },
    field: { frame() {} },
    play: (key) => log.push(key),
    tone() {},
    actionSound() {},
  })
  const p = { x: 1, z: 2, id: 1, yaw: 0, gait: 0 }
  const state = {
    enemy: { active: false, x: 0, z: 0 },
    players: [p],
    s: {
      field: {},
      after: {
        at: 1,
        beat: 0.4,
        end: 5,
        path: [
          [1, 1],
          [1, 2],
          [1, 3],
        ],
      },
    },
  }
  for (let i = 0; i < 150; i++) a.frame({ idx: 3, collision: () => false }, p, state, 1 + i / 30, 0)
  assert.deepEqual(log, ['tape', 'voice'])
})
test('十关落脚声有轻重、左右和遮挡，近处大于中距大于远处', () => {
  for (let i = 0; i < 10; i++) {
    const sample = (d, hunt = true, open = true) => {
      const log = []
      impact({ play: (...args) => log.push(args), tone() {} }, i, 2, hunt, d, -0.66, open)
      return log
    }
    const near = sample(2),
      walk = sample(2, false)
    assert.equal(
      near[0][0],
      ['clank', 'dog', 'waterFoot', 'mech', 'bones', 'swish', 'boots', 'wing', 'woodFoot', 'tile'][i],
    )
    assert.equal(near[0][3], -0.66)
    assert.ok(near[0][1] > walk[0][1] && near[1][2] !== walk[1][2])
    assert.ok(near[0][1] > sample(9)[0][1] && sample(9)[0][1] > sample(22)[0][1])
    assert.ok(sample(2, true, false)[0][1] < near[0][1])
    assert.equal(sample(31).length, 0)
    assert.equal(fieldSamples.includes('growl' + i), [0, 1, 4, 6, 9].includes(i))
  }
})
test('同一追兵的持续咆哮只启动一个声源，搜查时停止', () => {
  let starts = 0,
    stops = 0
  const node = () => ({
    connect(x) {
      return x
    },
    start() {
      starts++
    },
    stop() {
      stops++
    },
    gain: { setTargetAtTime() {} },
    pan: { setTargetAtTime() {} },
    playbackRate: { setTargetAtTime() {} },
  })
  const bus = {
    index: 1,
    buffers: { growl1: {} },
    roars: [],
    ctx: { currentTime: 1, createBufferSource: node, createGain: node, createStereoPanner: node },
  }
  const actor = { active: true, cryTarget: 2, pursuing: 2, mode: 'hunt', cryAt: 1 }
  for (let i = 0; i < 100; i++) pursue(bus, 0, actor, 1 + i / 30, 7, 0, true)
  assert.equal(starts, 1)
  actor.mode = 'search'
  pursue(bus, 0, actor, 5, 7, 0, true)
  assert.equal(stops, 1)
  assert.ok(!bus.roars[0])
})
test('直道不回头找格心，挡门选短边，不抄墙角，门打开后立即改走直线', () => {
  const w = 10,
    h = 10,
    blocked = new Uint8Array(w * h),
    closed = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++)
    if (i < w || i >= w * (h - 1) || i % w === 0 || i % w === w - 1) blocked[i] = 1
  const map = {
    w,
    h,
    blocked,
    gateByCell: new Int8Array(w * h),
    features: { closed },
    getStage: () => 0,
    wall: (x, z) => !!blocked[z * w + x],
  }
  const a = point(2, 3),
    b = point(8, 3)
  const g = { map, enemy: a, brain: {}, repath: 1, route: [point(1, 3)], huntTime: 5 }
  assert.equal(waypoint(g, b, 0.03), b)
  for (let j = 3; j <= 7; j++) closed[j * w + 5] = 1
  assert.equal(straight(map, point(4, 3), point(5, 2)), false)
  const q = waypoint(g, b, 0.03)
  assert.ok(q.z < a.z && len(a, q) < len(a, b) && straight(map, a, q))
  closed[3 * w + 5] = 0
  assert.equal(waypoint(g, b, 0.03), b)
})
