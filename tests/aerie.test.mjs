import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import { forkSide, leaves, opening, spans, notes, landmarks } from '../public/aerie.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 21, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('队员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 21 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 21, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 21, target })

test('空桥模型和六套 2K 木材带有可查验的离线来源', () => {
  const dir = new URL('../public/aerie/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 35)
  for (const [name, v] of Object.entries(files)) {
    const b = readFileSync(new URL(name, dir))
    assert.equal(createHash('sha256').update(b).digest('hex'), v.sha256)
    assert.equal(v.license, 'CC0-1.0')
    if (!name.endsWith('.glb')) continue
    const gl = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12)))
    assert.ok(gl.buffers.every((o) => !o.uri) && (!gl.images || gl.images.every((o) => !o.uri)))
    assert.equal(
      gl.nodes
        .filter((n) => n.mesh != null)
        .flatMap((n) => gl.meshes[n.mesh].primitives)
        .reduce((a, q) => a + gl.accessors[q.indices].count / 3, 0),
      v.triangles,
    )
  }
})
const dt = 1 / 30
for (const count of [1, 2, 3, 4])
  test(count + ' 人循风声、攀梯、观藤、踩板、转桥、荡过云层、坠落切出全程', () => {
    const { g, team } = enter(count, 1537 + count * 17539),
      p = team[0],
      s = g.state,
      q = s.aerie
    function step() {
      g.tick(dt)
      if (g.deaths || team.some((a) => a.splice > 0))
        assert.fail('掉落 ' + [s.done.length, q.time, ...team.map((a) => [a.x, a.z, a.baseY])])
    }
    function stand(n) {
      for (let i = 0; i < n; i++) {
        for (const a of team) keys(g, a, a.x, a.z - 1, 0)
        step()
      }
    }
    function walk(x, z) {
      for (let i = 0; i < 5900; i++) {
        let reached = true
        for (const a of team) {
          const d = Math.hypot(a.x - x, a.z - z)
          if (d > 0.13) reached = false
          keys(g, a, x, z, +(d > 0.13))
        }
        step()
        if (reached) return
      }
      assert.fail('挡住 ' + [s.done.length, x, z, ...team.map((a) => [a.x, a.z, a.baseY])])
    }
    function press(action, all = false) {
      for (const a of all ? team : [p]) {
        const o =
          action === 'look'
            ? opening(q.time)
            : g.map.items
                .filter((o) => o.action === action)
                .sort((b, c) => Math.hypot(b.x - a.x, b.z - a.z) - Math.hypot(c.x - a.x, c.z - a.z))[0]
        keys(g, a, o.x, o.z, 0)
        if (action === 'look') a.pitch = Math.atan2(o.baseY - a.baseY - 1.6, Math.hypot(o.x - a.x, o.z - a.z))
        const obj = focusAction(g.map, a, s)
        assert.equal(obj?.o?.action, action, JSON.stringify([s.done.length, a.x, a.z, obj]))
        assert.ok(use(g, a))
      }
    }
    const side = forkSide(s.nonce),
      x = 1080 + side * 300
    walk(1080, 2901.5)
    press('listen')
    stand(73)
    walk(1080, 2690)
    walk(x, 2690)
    walk(x, 2550)
    walk(x + side * 6, 2550)
    press('reed')
    stand(73)
    walk(x, 2550)
    walk(x, 2400)
    walk(1080, 2400)
    walk(1080, 2377.3)
    press('climb', true)
    stand(190)
    walk(1080, 2150)
    walk(1310, 2150)
    walk(1310, 2100)
    walk(1450, 2100)
    walk(1450, 2150)
    walk(1590, 2150)
    walk(1590, 2011.6)
    press('look')
    assert.equal(s.done.length, 4)
    walk(1590, 1810)
    walk(960, 1810)
    walk(960, 1620)
    press('trace')
    for (const k of leaves(s.nonce)) {
      const a = notes[k - 1]
      walk(a.x, 1620)
      walk(a.x, 1609)
      walk(a.x, 1620)
    }
    assert.equal(s.done.length, 5)
    walk(932, 1620)
    walk(932, 1400)
    walk(695, 1400)
    walk(695, 1450)
    walk(530, 1450)
    walk(530, 1400)
    walk(320, 1400)
    walk(320, 1231.5)
    press('turn')
    stand(135)
    assert.equal(s.done.length, 6)
    walk(320, 920)
    walk(940, 920)
    walk(940, 771)
    press('traverse', true)
    stand(240)
    assert.equal(s.done.length, 7)
    walk(940, 500)
    walk(1200, 500)
    walk(1200, 275)
    walk(1205, 275)
    press('quiet')
    stand(72)
    assert.ok(s.open)
    walk(1200, 275)
    walk(1200, 180.5)
    for (let i = 0; i < 145 && g.map.episode === 21; i++) {
      for (const a of team) keys(g, a, 1200, 140, 1)
      step()
    }
    assert.equal(g.map.episode, campaign.next(21))
    console.log(count + ' 人 ' + g.elapsed.toFixed(1) + ' 秒')
    recordPace(63, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })

const place = (p, x, z, baseY = 100) =>
  Object.assign(p, { x, z, baseY, vy: 0, lift: 0, yaw: 0, immune: 0, gait: 0 })
test('连续模式所有断点可落脚，转桥恢复实体桥面，拒绝断序或越界存档', () => {
  const { g } = enter(1, 46),
    log = record(g.snapshot())
  for (let n = 0; n <= 8; n++) {
    const done = Array.from({ length: n }, (_, i) => i + 1)
    const {
      g: v,
      team: [p],
    } = enter(1, 0, { ...log, done, aerie: { beats: 2, time: 351 } })
    assert.equal(v.state.done.length, n)
    assert.equal(v.state.aerie.time, 351)
    assert.equal(v.state.aerie.beats, n === 4 ? 2 : 0)
    assert.equal(v.map.joined, n >= 6)
    assert.equal(v.state.open, n === 8)
    assert.ok(walkable(v.map, p.x, p.z, 0.24, false, p.baseY))
    assert.ok(Math.abs(v.map.space.floor(p.x, p.z, p.baseY + 0.215) - p.baseY) < 0.215)
  }
  for (const done of [[1, 3], [1, 2, 3, 4, 5, 6, 7, 8, 9], [0]])
    assert.equal(enter(1, 0, { ...log, done }).g.state.done.length, 0)
})
test('上下桥面分别支撑，实体护栏挡人，云中失足不杀人、不丢道具', () => {
  const {
    g,
    team: [p],
  } = enter(1, 416)
  const m = g.map
  assert.ok(m.space.layers(1270, 2150).filter((y) => y > 0).length === 2)
  assert.ok(m.space.floor(1270, 2150, 150) > 139)
  assert.ok(m.space.floor(1270, 2150, 110) < 102)
  assert.ok(!walkable(m, 1081.29, 2800, 0.24, false, m.space.floor(1080, 2800, 200)))
  assert.ok(walkable(m, 1080, 2800, 0.24, false, m.space.floor(1080, 2800, 200)))
  g.tick(dt)
  const from = { ...p.lastDeck }
  const bag = p.bag.slice()
  place(p, 1086, 2906)
  for (let i = 0; i < 101; i++) g.tick(dt)
  assert.equal(g.deaths, 0)
  assert.equal(p.x, from.x)
  assert.equal(p.z, from.z)
  assert.deepEqual(p.bag, bag)
  assert.equal(p.splice, 0)
})
test('望远镜必须同时对准移动洞口的高度与方位，按完 F 转身不会撤销', () => {
  const {
    g,
    team: [p],
  } = enter(1, 937)
  const s = g.state
  s.done = [1, 2, 3]
  place(p, 1590, 2011.6, 136)
  p.pitch = 1
  use(g, p)
  assert.equal(s.done.length, 3)
  p.pitch = 0.064
  p.yaw = 1
  use(g, p)
  assert.equal(s.done.length, 3)
  for (let i = 0; i < 8; i++) g.tick(dt)
  p.yaw = 0
  const old = focusAction(g.map, p, s).target
  assert.ok(use(g, p, old))
  p.yaw = 3
  assert.equal(s.done.length, 4)
  assert.ok(!use(g, p, old))
  assert.equal(s.done.length, 4)
})
test('两人踩同一块板只算一次，踩错后能重来，绳尾配重缩短转桥用时', () => {
  const {
    g,
    team: [p, b],
  } = enter(2, 145)
  const s = g.state,
    q = s.aerie
  s.done = [1, 2, 3, 4]
  const seq = leaves(s.nonce)
  const step = (p, k) => place(p, notes[k - 1].x, 1609, 126)
  step(p, seq[0])
  step(b, seq[0])
  g.tick(dt)
  assert.equal(q.beats, 1)
  step(p, seq[2])
  g.tick(dt)
  assert.equal(q.beats, 0)
  place(b, 960, 1620, 126)
  g.tick(dt)
  for (const k of seq) {
    step(p, k)
    g.tick(dt)
  }
  assert.equal(s.done.length, 5)
  place(p, 320, 1231.5, 108)
  place(b, 323, 1230, 108)
  b.low = true
  use(g, p)
  assert.equal(q.turn, 0)
  assert.equal(g.map.space.floor(320, 1217, 109), -300)
  for (let i = 0; i < 64; i++) {
    g.input(b, { type: 'keys', level: 21, low: true })
    g.tick(dt)
  }
  assert.equal(s.done.length, 6)
  assert.equal(g.map.space.floor(320, 1217, 109), 108)
  assert.equal(walkable(g.map, 320, 1217, 0.24, false, 108), true)
  for (const x of [318.7, 321.3]) assert.equal(walkable(g.map, x, 1217, 0.24, false, 108), false)
  assert.equal(g.map.space.headroom(320, 1217, 106), 107.59)
  g.map.joined = true
  g.map.joined = false
  assert.equal(g.map.space.floor(320, 1217, 109), -300)
  assert.equal(walkable(g.map, 318.7, 1217, 0.24, false, 108), true)
})
