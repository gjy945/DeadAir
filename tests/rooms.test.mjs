import { supplies } from '../public/supplies.js'
import { lighting } from '../public/surfaces.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { point, walkable, clear, path, near, move } from '../public/levels.js'
import { record } from '../public/districts.js'
const face = (d, k) => ({ x: d.x - k * d.dx, z: d.z - k * d.dz, yaw: Math.atan2(-k * d.dx, -k * d.dz) })
function start(level, n = 1) {
  const g = new Game({ level, solo: n === 1, emit() {} })
  for (let i = 0; i < n; i++) g.add('队员' + i)
  g.input(g.players[0], { type: 'start', level })
  for (const p of g.players) g.input(p, { type: 'ready', level })
  g.sleep = 10000
  return g
}
test('十层八十间房，门背后有可达的独立空间。双向开关、机关、门框和视线一致', () => {
  const signs = new Set()
  for (let level = 0; level < 10; level++) {
    const g = start(level),
      m = g.map,
      p = g.players[0]
    g.state.stage = 3
    m.setStage(3)
    const rooms = m.features.doors.filter((a) => a.room)
    assert.equal(rooms.length, 8)
    let sites = 0
    for (const d of rooms) {
      const r = d.room
      const key = level + ' ' + r.name
      assert.ok(!signs.has(r.name), key)
      signs.add(r.name)
      const front = face(d, 1.85),
        back = face(d, -1.85)
      Object.assign(p, front)
      const toggle = () => {
        assert.equal(near(m, p), undefined, key)
        assert.equal(m.features.interact(p)?.id, d.id, key)
        g.time += 1
        g.input(p, { type: 'use', level })
      }
      if (g.state.doors.includes(d.number)) toggle()
      assert.ok(!clear(m, front, back) && !walkable(m, d.x, d.z, 0.08), key)
      assert.ok(!path(m, front, back, true), key)
      toggle()
      assert.ok(clear(m, front, back) && walkable(m, d.x, d.z), key)
      assert.ok(path(m, front, back, true), key)
      assert.ok(!walkable(m, d.x + d.dz * 0.93, d.z - d.dx * 0.93), key)
      const body = { ...front, stamina: 1 }
      for (let step = 0; step < 120 && Math.hypot(body.x - back.x, body.z - back.z) > 0.1; step++)
        move(m, body, { side: 0, fwd: 1 }, 1 / 30)
      assert.ok(Math.hypot(body.x - back.x, body.z - back.z) < 0.2, key)
      for (const item of m.items.filter((a) => m.roomAt(a.i, a.j) === r)) {
        assert.equal(item.kind, 'field', key)
        assert.ok(path(m, back, point(item.i, item.j)), key)
        sites++
      }
      Object.assign(p, back)
      toggle()
      assert.ok(!clear(m, back, front), key)
      toggle()
    }
    assert.equal(sites, 3)
  }
  assert.equal(signs.size, 80)
})
test('两名玩家同时按门只开一次，关门防夹，非医院关卡读档会保留门态', () => {
  const g = start(0, 2),
    [a, b] = g.players,
    d = g.map.features.doors[0]
  for (const p of [a, b]) {
    Object.assign(p, face(d, 1.55))
    request(g, p, { type: 'use', level: 0 })
  }
  for (let j = 0; j < 18; j++) g.tick(1 / 30)
  assert.ok(g.state.doors.includes(d.number))
  Object.assign(b, { x: d.x, z: d.z })
  g.input(a, { type: 'use', level: 0 })
  assert.ok(g.state.doors.includes(d.number))
  const copy = new Game({ level: 0, solo: true, save: JSON.parse(JSON.stringify(record(g.snapshot(), a.id))) })
  assert.ok(copy.state.doors.includes(d.number))
})

test('十层附房补给可拾取，侧窗只依附实墙且受光格不会穿过关闭的门', () => {
  for (let level = 0; level < 10; level++) {
    const g = start(level),
      m = g.map
    m.setStage(3)
    const extras = supplies(m).slice(11)
    assert.equal(extras.length, 3)
    for (const q of extras) {
      assert.ok(walkable(m, q.x, q.z, 0.12))
      assert.equal(m.roomAt(Math.floor(q.x / 2.6), Math.floor(q.z / 2.6))?.sector, q.zone)
    }
    const { panes, field } = lighting(m).wells
    if (level === 9) assert.equal(panes.size, 0)
    else assert.ok(panes.size)
    for (const [cell, [a, c]] of panes) {
      const i = cell % m.w,
        j = Math.floor(cell / m.w)
      assert.equal(m.at(i + a, j + c), '#')
      assert.ok(m.blank(i, j))
    }
    for (let k = 0; k < field.length; k += 4) {
      if (!field[k + 3]) continue
      const cell = k / 4,
        a = field[k] - 1,
        c = field[k + 1] - 1,
        n = field[k + 2]
      assert.ok(panes.has(cell + n * (a + c * m.w)))
      for (let t = 0; t <= n; t++) {
        const x = (cell % m.w) + t * a,
          y = Math.floor(cell / m.w) + t * c
        assert.equal(m.at(x, y), '.')
        assert.notEqual(m.features.cellAt((x + 0.5) * 2.6, (y + 0.5) * 2.6)?.kind, 'ward')
      }
    }
  }
})
test('解锁后从出生点可抵达所有房门，门内外落脚点均无阻挡', () => {
  let count = 0
  for (let level = 0; level < 10; level++) {
    const m = start(level).map
    m.setStage(3)
    m.features.setDoors(m.features.doors.map((d) => d.number))
    for (const d of m.features.doors) {
      for (const k of [-1, 1]) {
        const dest = point(d.i + k * d.dx, d.j + k * d.dz)
        assert.ok(walkable(m, dest.x, dest.z))
        assert.ok(path(m, m.spawn, dest, true))
      }
      count++
    }
  }
  assert.equal(count, 95)
})
