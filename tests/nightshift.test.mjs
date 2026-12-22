import { dockName, fileSlot, liveWire, officeBelt, officeSentries } from '../public/office.js'
import { bodyFits } from '../public/pursuit-space.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { finishLine, stations } from '../public/freight.js'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { point, near, path, walkable, len } from '../public/levels.js'
import { roles } from '../public/cast.js'
import { sideHint } from '../public/nightshift.js'

function start(level, count = 4) {
  const g = new Game({ level, solo: count === 1 })
  for (let i = 0; i < count; i++) g.add('夜班' + i)
  g.input(g.players[0], { type: 'start', level })
  for (const p of g.players) g.input(p, { type: 'ready', level })
  g.sleep = 10000
  if (count > 1) for (const p of g.players) p.immune = 10000
  return g
}
function aim(g, p, key) {
  const o = g.map.items.find((o) => o.s === String(key))
  const q = point(o.i, o.j)
  Object.assign(p, q, { baseY: o.baseY || 0, yaw: Math.atan2(q.x - o.x, q.z - o.z) })
  assert.equal(near(g.map, p), o)
}
function tick(g, n = 18) {
  for (let k = 0; k < n; k++) g.tick(1 / 30)
}
function use(g, key, which = [0]) {
  for (const i of which) {
    const p = g.players[i]
    aim(g, p, key)
    request(g, p, { type: 'use', level: g.map.episode })
  }
  tick(g)
}
test('支线设备、北门和躲藏柜均可达，四人开局使用独立录像编号', () => {
  for (const level of [10, 11]) {
    const g = start(level)
    assert.equal(g.snapshot().level, level)
    assert.equal(g.map.l.layer.number, level === 10 ? 1 : 4)
    for (const o of g.map.items) {
      const target = { ...point(o.i, o.j), baseY: o.baseY || 0 }
      assert.ok(walkable(g.map, target.x, target.z, 0.24, false, target.baseY))
      assert.ok(path(g.map, g.map.spawn, target, true)?.length)
      aim(g, g.players[0], o.s)
    }
    request(g, g.players[0], { type: 'use', level: g.idx })
    assert.ok(!g.players[0].pending)
  }
})
test('仓库四人同时拆箱不复制电芯，停电换货、北门联锁和撤离', () => {
  for (const nonce of [0, 1, 2]) {
    const g = start(10),
      s = g.state
    g.reseed(nonce)
    const a = (s.empty % 3) + 1
    use(g, s.empty)
    assert.equal(s.cells, 0)
    use(g, a, [0, 1, 2, 3])
    assert.equal(s.cells, 1)
    use(g, 5, [1, 2])
    assert.equal(s.cells, 0)
    const empty = s.empty
    s.nextCut = g.time + 0.01
    tick(g)
    assert.notEqual(s.empty, empty)
    use(g, empty)
    assert.equal(s.cells, 0)
    tick(g, 368)
    use(g, empty, [3])
    use(g, 4, [2])
    assert.equal(s.cells, 0)
    use(g, 'X')
    assert.equal(s.open, false)
    s.nextCut = g.time + 0.01
    tick(g)
    use(g, 'X')
    assert.equal(s.open, false)
    Object.assign(s.freight, { distance: finishLine, stop: stations.length })
    use(g, 'X')
    assert.equal(s.open, true)
    use(g, 'X', [1, 2, 3])
    assert.equal(g.phase, 'play')
    use(g, 'X')
    assert.equal(g.phase, 'end')
  }
})
test('办公室六种窗位，亮窗报警，黑窗验收单共享，遮光后四人撤离', () => {
  const seen = new Set()
  for (let i = 0; i < 6; i++) {
    const g = start(11),
      s = g.state
    g.reseed(i)
    seen.add(s.opaque.join())
    use(
      g,
      [1, 2, 3, 4].find((n) => !s.opaque.includes(n)),
    )
    assert.ok(s.warning > 0)
    assert.equal(s.done.length, 0)
    use(g, s.opaque[0], [1, 3])
    use(g, 5)
    assert.equal(s.open, false)
    use(g, s.opaque[1], [2])
    assert.match(sideHint(g.map, s), /总闸/)
    use(g, 5)
    assert.equal(s.open, false)
    use(g, 'X')
    assert.equal(g.players[0].out, false)
    const p = g.players[0]
    const work = (site, slot = 0) => use(g, dockName(site, slot))
    work(0)
    work(1, (fileSlot(i) + 1) % 3)
    assert.equal(s.film.site, 1)
    work(1, fileSlot(i))
    work(2)
    work(2, 1)
    assert.equal(s.film.site, 2)
    p.keys.low = p.low = true
    work(2, 1)
    p.keys.low = p.low = false
    work(3, 0)
    assert.equal(s.film.step, 0)
    for (const index of [1, 0, 2]) work(3, index)
    work(4, liveWire(i))
    work(5)
    work(5)
    assert.equal(s.film.step, 0)
    work(5)
    tick(g, 72)
    work(5)
    assert.equal(s.film.site, 6)
    work(6)
    assert.equal(s.film.site, 6)
    p.x -= 0.6
    p.low = p.keys.low = true
    request(g, p, { type: 'use', level: 11 })
    tick(g)
    work(7)
    assert.ok(s.open)
    use(g, 'X', [0, 1, 2, 3])
    assert.equal(g.phase, 'end')
  }
  assert.equal(seen.size, 6)
})
test('支线追兵可见即追，转角后搜查，目标丢失时不穿墙跳位', () => {
  for (const level of [10, 11]) {
    const g = start(level, 1),
      p = g.players[0],
      e = g.enemy
    Object.assign(p, { immune: 0, yaw: 0 })
    Object.assign(e, { x: p.x, z: p.z - 2.6, yaw: 0, active: true })
    g.sleep = 0
    tick(g, 1)
    assert.equal(e.mode, 'hunt')
    assert.equal(e.pursuing, p.id)
    p.hidden = g.map.items.find((o) => o.kind === 'hide').id
    for (let i = 0; i < 450; i++) {
      const old = { x: e.x, z: e.z }
      tick(g, 1)
      assert.ok(len(e, old) < 0.26)
      assert.ok(!g.map.collision(e.x, e.z))
    }
    assert.notEqual(e.mode, 'hunt')
  }
})
test('外部演员逐件验证许可、来源、GLB 包头、关键材质和校验值', () => {
  const manifest = JSON.parse(readFileSync('public/cast/credits.txt'))
  assert.deepEqual(Object.keys(manifest).sort(), [...roles, 'mask', 'suit', 'arms'].sort())
  assert.equal(new Set(roles).size, 12)
  for (const [role, s] of Object.entries(manifest)) {
    assert.equal(s.license, 'CC BY 4.0')
    assert.ok(s.author && s.title)
    assert.match(s.page, /^https:\/\/sketchfab.com\/3d-models\//)
    const b = readFileSync('public/cast/' + role + '.glb')
    assert.equal(b.readUInt32LE(8), b.length)
    assert.equal(createHash('sha256').update(b).digest('hex'), s.sha256)
    const gl = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
    assert.ok(gl.meshes.length > 0 && gl.materials.length > 0)
    assert.ok(gl.images?.every((img) => img.bufferView != null) ?? true)
  }
})

test('断电时两人分别守灯可合闸，已死亡的值班员不能占位', () => {
  const g = start(10, 2)
  g.crossroads = true
  g.state.done = [1, 2, 4, 5]
  g.state.blackout = 6
  const [a, b] = g.players
  aim(g, a, 4)
  aim(g, b, 5)
  tick(g, 2)
  assert.equal(g.state.open, false)
  Object.assign(g.state.freight, { distance: finishLine, stop: stations.length })
  b.out = b.spectator = true
  tick(g, 2)
  assert.equal(g.state.open, false)
  b.out = b.spectator = false
  tick(g, 2)
  assert.equal(g.state.open, true)
})

test('手电在过道中照黑窗可以查章，短照中断和多名队友同照不重复计数', () => {
  const g = start(11, 2)
  g.crossroads = true
  const n = g.state.opaque[0]
  for (const p of g.players) {
    aim(g, p, n)
    p.x += Math.sin(p.yaw) * 1.4
    p.z += Math.cos(p.yaw) * 1.4
    p.bag[0] = 'lamp'
    p.light = true
  }
  tick(g, 26)
  for (const p of g.players) p.light = false
  tick(g, 2)
  for (const p of g.players) p.light = true
  tick(g, 24)
  assert.deepEqual(g.state.done, [])
  tick(g, 22)
  assert.deepEqual(g.state.done, [n])
})

test('办公室的互动桌、航空步道和巡逻起点与碰撞一致', () => {
  const g = start(11, 1),
    m = g.map
  for (const [i, j] of officeSentries) {
    const q = point(i, j)
    assert.ok(bodyFits(m, q.x, q.z))
  }
  for (const o of m.items.filter((a) => a.task === 'wash' || a.task === 'reel')) {
    assert.ok(!walkable(m, o.x, o.z + 0.71))
    assert.ok(!bodyFits(m, o.x, o.z + 0.71))
  }
  assert.ok(officeBelt(point(210, 7), 1)[0] < 0)
  assert.ok(officeBelt(point(150, 4), 1)[0] > 0)
  assert.equal(officeBelt({ ...point(150, 4), lift: 0.3 }, 1), undefined)
  assert.equal(officeBelt(point(150, 5), 1), undefined)
})
test('片盒不能跨房传递，近处队友可以接手，失去持有人后可从原站取回', () => {
  const g = start(11, 3),
    s = g.state
  for (const k of [...s.opaque, 5]) use(g, k)
  const [first, next, third] = g.players
  use(g, dockName(0), [1])
  assert.equal(s.film.site, 0)
  aim(g, first, dockName(0))
  use(g, dockName(0), [1])
  assert.equal(s.film.holder, next.id)
  next.out = true
  tick(g, 2)
  assert.equal(s.film.holder, first.id)
  first.out = true
  tick(g, 2)
  assert.equal(s.film.holder, 0)
  aim(g, third, dockName(0))
  tick(g, 2)
  assert.equal(s.film.holder, third.id)
  assert.equal(s.film.site, 1)
})
test('装片室交换操作员后，拉链只开一次，手电直射会阻止装片', () => {
  const g = start(11, 2),
    s = g.state,
    [a, b] = g.players
  for (const k of [...s.opaque, 5, dockName(0), dockName(1, fileSlot(s.nonce))]) use(g, k)
  aim(g, a, dockName(2))
  use(g, dockName(2), [1, 0])
  assert.equal(s.film.holder, b.id)
  assert.equal(s.film.step, 1)
  a.light = true
  aim(g, a, dockName(2, 1))
  b.low = b.keys.low = true
  use(g, dockName(2, 1), [1])
  assert.equal(s.film.site, 2)
  a.light = false
  use(g, dockName(2, 1), [1])
  assert.equal(s.film.site, 3)
  use(g, dockName(10), [0])
  assert.ok(s.film.shade)
  assert.equal(s.film.holder, b.id)
})
