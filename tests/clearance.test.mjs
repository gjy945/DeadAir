import { waypoint } from '../src/search.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { Prediction } from '../public/prediction.js'
import { path, point, layout, move, jump, walkable, clear, len } from '../public/levels.js'
import { fixture } from '../public/placement.js'
import { roomHeight, facingSign, elevation } from '../public/landing.js'
import { finishes } from '../public/surfaces.js'
import { bodyFits, slideBody, passage } from '../public/pursuit-space.js'
import { clue, Guidance } from '../public/guidance.js'
import { Sound } from '../public/audio.js'
const walk = { side: 0, fwd: 1, run: false, low: false }
const stop = { ...walk, fwd: 0 }
test('十关渲染与物理天花板标高一致，保持普通跳弧', () => {
  const prev = [2.96, 3.56, 5.62, 3.34, 3.12, 3.4, 3.26, 3.04, 5.65, 3.82]
  for (let i = 0; i < 10; i++) {
    assert.equal(roomHeight[i], finishes[i][6])
    assert.ok(roomHeight[i] - prev[i] > 0.59)
    const m = layout(i),
      p = { ...m.spawn, yaw: 0, stamina: 1 }
    assert.ok(jump(m, p, stop))
    let top = 0
    for (let j = 0; j < 32; j++) {
      move(m, p, stop, 1 / 60)
      top = Math.max(top, elevation(p))
    }
    assert.ok(top > 0.52 && top < 0.53)
    assert.equal(elevation(p), 0)
  }
})
test('实景空桌、座椅、轮椅、病床可以正面跳上，停稳、复跳、离开并落地', () => {
  const seen = new Set()
  for (const level of [0, 4, 7, 8]) {
    const m = layout(level)
    m.setStage(m.zones.length)
    for (const o of m.obstacles) {
      const kind = fixture(level, o.s, o.i, o.j) || o.s
      if (!['desk', 'chairs', 'sofa', 'wheel', 'A', 'B'].includes(kind) || seen.has(kind)) continue
      const front = kind === 'A' ? -1 : facingSign(m.at, o.i, o.j)
      const high =
        kind === 'A'
          ? 0.532
          : kind === 'B'
            ? 0.88
            : kind === 'desk'
              ? 0.788
              : kind === 'wheel'
                ? 0.57
                : kind === 'chairs'
                  ? 0.6
                  : 0.47
      const side = kind === 'B'
      const start = kind === 'A' && (o.j - 6) % 4 < 2 ? 1.62 : 1.15
      const p = {
        x: o.x + (side ? 1.24 : 0),
        z: o.z + (side ? 0 : start * front),
        yaw: side ? Math.PI / 2 : front < 0 ? Math.PI : 0,
        stamina: 1,
      }
      if (!walkable(m, p.x, p.z) || !jump(m, p, walk)) continue
      for (let j = 0; j < 54; j++) move(m, p, j < 33 ? walk : stop, 1 / 60)
      if (p.baseY !== high) continue
      assert.ok(walkable(m, p.x, p.z, 0.24, false, high))
      assert.ok(!walkable(m, p.x, p.z))
      assert.equal(p.landings, 1)
      assert.ok(jump(m, p, stop))
      for (let j = 0; j < 46; j++) move(m, p, stop, 1 / 60)
      assert.equal(p.baseY, high)
      assert.equal(p.landings, 2)
      p.yaw += Math.PI
      for (let j = 0; j < 100; j++) move(m, p, j < 35 ? walk : stop, 1 / 60)
      assert.equal(elevation(p), 0, kind)
      assert.equal(p.landings, 3)
      seen.add(kind)
    }
  }
  assert.deepEqual([...seen].sort(), ['A', 'B', 'chairs', 'desk', 'sofa', 'wheel'])
})
test('桌面可以被看见，怪物躯干不能越过实墙或关闭的门', () => {
  const m = layout(0)
  const o = m.obstacles.find((q) => fixture(0, q.s, q.i, q.j) === 'desk')
  const front = facingSign(m.at, o.i, o.j)
  const a = { ...o, z: o.z + front * 1.21 },
    b = { ...o, baseY: 0.788 }
  assert.ok(clear(m, a, b))
  assert.ok(!passage(m, a, b))
  const map = { w: 8, idx: 0, features: { closed: new Uint8Array(64) }, collision: (x, z) => x >= 6 && z < 5 }
  const e = { x: 4, z: 3 }
  slideBody(map, e, 5, 1.5)
  assert.ok(e.x < 5.48 && e.z > 4.48 && bodyFits(map, e.x, e.z))
  map.features.closed[3 * 8 + 3] = 1
  const c = point(1, 3)
  slideBody(map, c, 14, 0)
  assert.ok(c.x < 3 * 2.6 - 0.52 && bodyFits(map, c.x, c.z))
})
test('单人不同帧率下回放延迟快照，启停、转向及重复输入不回退', () => {
  for (const hz of [15, 30, 60, 144]) {
    const g = new Game({ solo: true, level: 0 })
    g.add('测试')
    const host = g.players[0]
    g.input(host, { type: 'start' })
    g.input(host, { type: 'ready', level: 0 })
    const motion = new Prediction()
    let local = { ...host },
      queue = [],
      debt = 0
    for (let n = 1; n <= hz * 6; n++) {
      const k = {
        ...walk,
        run: true,
        fwd: n % hz < hz * 0.76 ? 1 : 0,
        yaw: (Math.floor(n / hz) * Math.PI) / 2,
        step: 1 / hz,
      }
      local.yaw = k.yaw
      const entry = motion.input(k, (n * 1000) / hz)
      const submit = () => g.input(host, { type: 'keys', level: 0, ...entry })
      submit()
      submit()
      motion.advance(g.map, local, k, 1 / hz)
      debt += 30 / hz
      while (debt >= 1) {
        debt--
        g.tick(1 / 30)
      }
      assert.ok(len(local, host) < 0.001, '主机与本机位置不同 ' + hz + ' ' + n)
      if (n % Math.max(1, Math.round(hz / 15)) === 0) queue.push({ ...host })
      if (queue.length > 2) {
        const before = { ...local }
        local = motion.receive(g.map, local, queue.shift(), (1000 * n) / hz, true)
        assert.ok(len(before, local) < 0.00001)
        assert.ok(Math.hypot(motion.dx, motion.dz) < 0.001)
      }
    }
  }
})
test('全部入口、30 个区域与出口可查思路，追逐、躲藏和换区不误触发', () => {
  for (let i = 0; i < 10; i++) {
    const g = new Guidance(),
      m = layout(i)
    for (let stage = -1; stage <= 3; stage++) {
      const s = { stage, done: [], open: stage === 3, field: { used: [] } }
      for (const p of [{ chased: true }, { down: 4 }, { hidden: 0 }, { out: true }, { spectator: true }])
        assert.equal(g.update(m, s, p, 200), undefined)
      assert.equal(g.update(m, s, {}, 104), undefined)
      assert.ok(g.update(m, s, {}, 1).length > 7)
      assert.equal(g.update(m, s, {}, 150), undefined)
      assert.ok(g.request(m, s).length > 7)
      if (stage < 3) assert.notEqual(clue(m, s), clue(m, s, true))
    }
    const s = { stage: 0, done: [], field: { used: [] } }
    g.sync(m, s)
    g.errors = 2
    assert.ok(g.update(m, s, {}, 0.01))
    s.field.used.push(0)
    assert.equal(g.update(m, s, {}, 0.01), undefined)
    assert.equal(g.errors, 0)
  }
})
test('停止自己的跑步声不切断怪物声道', () => {
  const sound = new Sound({})
  let ended = 0
  sound.shoe = {
    stop() {
      ended++
    },
  }
  sound.roars = [{ active: true }]
  sound.stopShoes()
  sound.stopShoes()
  assert.equal(ended, 1)
  assert.equal(sound.roars[0].active, true)
})

test('十种体型穿过八十道真实房门，开门双向通过，关门和门框不可穿', () => {
  let doors = 0,
    segments = 0
  for (let i = 0; i < 10; i++) {
    const m = layout(i)
    m.setStage(3)
    for (const d of m.features.doors.filter((d) => d.room)) {
      const from = { x: d.x - 2.3 * d.dx, z: d.z - 2.3 * d.dz },
        to = { x: d.x + 2.3 * d.dx, z: d.z + 2.3 * d.dz }
      const label = i + ' ' + d.room.name
      m.features.setDoors([])
      assert.ok(!passage(m, from, to), label)
      const blocked = { ...from }
      slideBody(m, blocked, to.x - from.x, to.z - from.z)
      assert.ok(len(blocked, d) > 1.28, label)
      m.features.setDoors([d.number])
      assert.ok(!bodyFits(m, d.x + 0.52 * d.dz, d.z - 0.52 * d.dx), label)
      for (const [a, b] of [
        [from, to],
        [to, from],
      ]) {
        const e = { ...a }
        assert.ok(passage(m, a, b), label)
        for (let j = 0; j < 40; j++) {
          slideBody(m, e, (b.x - a.x) / 40, (b.z - a.z) / 40)
          assert.ok(bodyFits(m, e.x, e.z), label)
          segments++
        }
        assert.ok(len(e, b) < 0.0001, label)
      }
      doors++
    }
  }
  assert.equal(doors, 80)
  assert.equal(segments, 6400)
})

test('追兵从各关出生点走进全部房间，全程按体型检查路径', () => {
  let n = 0,
    steps = 0
  for (let i = 0; i < 10; i++) {
    const map = layout(i)
    map.setStage(3)
    map.features.setDoors(map.features.doors.map((d) => d.number))
    for (const d of map.features.doors.filter((d) => d.room)) {
      const target = point(d.i + d.dx, d.j + d.dz)
      const route = path(map, map.spawn, target, true)
      const e = { ...map.spawn }
      const g = { enemy: e, map, route: [], brain: {}, repath: 0, huntTime: 1 }
      let stall = 0
      for (let j = 0; j < route.length * 42 + 100 && len(e, target) > 0.15; j++) {
        const q = waypoint(g, target, 1 / 30)
        if (!q) break
        const step = Math.min(1, 0.11 / len(e, q)),
          old = { ...e }
        slideBody(map, e, (q.x - e.x) * step, (q.z - e.z) * step)
        if (!bodyFits(map, e.x, e.z)) throw Error('outside')
        if (len(e, old) < 0.0001) stall++
        else stall = 0
        if (stall >= 40) break
        steps++
      }
      n++
      assert.ok(len(e, target) <= 0.15, d.room.name)
    }
  }
  assert.equal(n, 80)
  console.log({ n, steps })
})
