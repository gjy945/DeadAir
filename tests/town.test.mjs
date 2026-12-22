import { recordPace } from './route-pace.mjs'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { record } from '../public/districts.js'
import { focusAction } from '../public/interaction.js'
import { walkable, campaign } from '../public/levels.js'
import { melody, homes, spine, ground, townRay } from '../public/town.js'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'

function enter(n, seed, save) {
  const g = new Game({ level: 16, solo: n === 1, continuous: true, crossroads: true, save })
  if (!save) g.reseed(seed)
  const team = Array.from({ length: n }, (_, i) => g.add('场记' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 16 })
  return { g, team }
}
const keys = (g, p, x, z, fwd) =>
  g.input(p, { type: 'keys', level: 16, fwd, run: true, yaw: Math.atan2(p.x - x, p.z - z) })
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { type: 'use', level: 16, target })

test('动画镇模型和三套 2K 地表材质带有可查验的离线来源', () => {
  const dir = new URL('../public/town/', import.meta.url)
  const files = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.equal(Object.keys(files).length, 51)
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
function stand(p, x, z, yaw = 0) {
  Object.assign(p, { x, z, baseY: ground(x, z), yaw, vy: 0, lift: 0, immune: 0 })
}
test('24 间房的双面门、过期 F、柜子和闭门视线', () => {
  const {
    g,
    team: [p, q],
  } = enter(2, 55)
  for (const [i, [x, z]] of homes.entries()) {
    stand(p, x, z + 3.14)
    stand(q, x, z + 3.14)
    const target = focusAction(g.map, p, g.state)?.target
    assert.ok(target?.startsWith('town/'))
    assert.ok(!walkable(g.map, x, z + 2))
    assert.ok(!townRay(g.map, p, { x, z }))
    assert.ok(use(g, p, target))
    p.yaw = 2
    assert.ok(walkable(g.map, x, z + 2))
    assert.ok(townRay(g.map, p, { x, z }))
    assert.equal(use(g, q, target), undefined)
    stand(q, x, z + 0.81, Math.PI)
    assert.ok(use(g, q))
    assert.ok(!walkable(g.map, x, z + 2))
    stand(p, x + 2.24, z - 0.2)
    p.light = true
    use(g, p)
    assert.equal(p.hidden, null)
    p.light = false
    for (let j = 0; j < 6; j++) g.tick(dt)
    assert.ok(use(g, p))
    assert.ok(p.hidden != null)
    assert.ok(use(g, p))
    assert.equal(p.hidden, null)
  }
})
test('日间木偶不攻击、看不见背后、入夜追踪最后位置后离开，铁狗仅在看见动布景时扑上来', () => {
  const {
      g,
      team: [p],
    } = enter(1, 6),
    f = g.state.town,
    a = f.actors[0]
  stand(p, 688, 1596)
  g.tick(dt)
  assert.equal(a.mode, 'idle')
  g.time = 182
  stand(p, 676, 1596)
  g.tick(dt)
  assert.equal(a.mode, 'walk')
  stand(p, 686, 1596)
  g.tick(dt)
  assert.ok(p.chased)
  stand(p, 687, 1583)
  g.tick(dt)
  assert.equal(a.mode, 'search')
  for (let i = 0; i < 180; i++) g.tick(dt)
  assert.equal(a.mode, 'walk')
  assert.equal(p.chased, false)
  g.state.done = [1, 2, 3, 4, 5, 6]
  stand(p, 679, 198.65)
  const guard = f.actors[6]
  Object.assign(guard, { x: 682, z: 200, yaw: -1.9 })
  g.tick(dt)
  assert.equal(guard.mode, 'walk')
  guard.yaw = -1.9
  assert.ok(use(g, p))
  assert.equal(guard.mode, 'chase')
  assert.equal(g.state.done.length, 6)
})
test('连续录像只恢复合法场次、门和曲谱进度，桥上坠落回桥头', () => {
  const { g } = enter(1, 31)
  Object.assign(g.state, { done: [1, 2, 3, 4, 5, 6] })
  g.state.town.doors = [2, 4, 8, 150]
  const save = JSON.parse(JSON.stringify(record(g.snapshot())))
  const {
    g: r,
    team: [p],
  } = enter(1, 0, save)
  assert.deepEqual(r.state.town.doors, [2, 4, 8])
  assert.ok(r.state.town.bridge)
  assert.equal(p.z, 561)
  stand(p, spine(370) + 3.14, 370, -Math.PI / 2)
  keys(r, p, p.x + 10, p.z, 1)
  for (let i = 0; i < 34; i++) r.tick(dt)
  assert.ok(p.down > 0)
  for (let i = 0; i < 151; i++) r.tick(dt)
  assert.ok(Math.abs(p.z - 561) < 1)
  assert.equal(enter(1, 0, { ...save, done: [1, 3] }).g.state.done.length, 0)
})
for (const n of [1, 2, 3, 4])
  test(n + ' 人从镇口步行到剧院，按道路跑走并完成实物交互', () => {
    const { g, team } = enter(n, 3247 + n),
      p = team[0],
      s = g.state,
      f = s.town
    function wait(sec) {
      for (let i = 0; i < sec * 30; i++) g.tick(dt)
    }
    function walk(x, z) {
      for (let i = 0; i < 11000; i++) {
        let reached = true
        for (const q of team) {
          const go = Math.hypot(x - q.x, z - q.z) > 0.13
          keys(g, q, x, z, +go)
          if (go) reached = false
        }
        g.tick(dt)
        if (reached) return
      }
      assert.fail('走不到 ' + [x, z] + ' 从 ' + [p.x, p.z, p.baseY, g.time, g.deaths, s.done.length])
    }
    function press(i, yaw) {
      const o = g.map.items[i]
      keys(g, p, o.x, o.z, 0)
      if (yaw !== undefined) p.yaw = yaw
      const target = focusAction(g.map, p, s)
      assert.equal(target?.o?.id, i, JSON.stringify([p.x, p.z, p.baseY, target?.target, s.done, g.time]))
      assert.ok(use(g, p))
    }
    const road = (...nodes) => nodes.forEach((pos) => walk(...pos))
    walk(702, 1592.8)
    press(0)
    road([690, 1593], [460, 1515], [220, 1445], [220, 1443.4])
    press(g.map.items.find((o) => o.kind === 'cottage' && o.house === 4).id)
    walk(220, 1440.63)
    while (f.beat !== 4) g.tick(dt)
    press(1)
    assert.equal(s.done.length, 2)
    road([220, 1444], [711, 1430], [1180, 1424], [1190, 1420], [1190, 1419.4])
    press(g.map.items.find((o) => o.kind === 'cottage' && o.house === 6).id)
    walk(1190, 1416.32)
    for (const j of melody(s)) press([2, 10, 11][j - 1])
    assert.equal(s.done.length, 3)
    road([1190, 1423], [921, 1053], [692, 1210], [504, 1166], [205, 1015.6])
    press(3, -0.54)
    assert.equal(s.done.length, 4)
    road([202, 1003], [421, 920], [702, 1000], [1120, 822], [1132, 806.54])
    press(4)
    assert.equal(s.done.length, 4)
    wait(0.21)
    press(4, 1.05)
    assert.equal(s.done.length, 5)
    road([1100, 802], [870, 653], [702, 560.7])
    press(5)
    assert.ok(f.bridge)
    walk(703.32, 560)
    for (let z = 556; z >= 240; z -= 4) walk(spine(z), z)
    walk(702, 239)
    assert.equal(p.baseY, 132)
    road([702, 214], [679, 199])
    for (let tries = 0; tries < 4 && s.done.length === 6; tries++) {
      press(6)
      if (s.done.length === 6) wait(0.5)
    }
    assert.equal(s.done.length, 7)
    road([703, 198], [704, 162], [718, 158.7])
    press(13)
    assert.equal(s.done.length, 7)
    wait(0.21)
    press(7)
    assert.equal(s.done.length, 8)
    road([702, 149], [702, 139.52])
    press(8)
    wait(0.54)
    assert.ok(f.size > 1)
    for (const q of team) keys(g, q, 702, 158, 0)
    wait(4)
    assert.ok(s.open)
    road([706, 139], [706, 121], [702, 119.8])
    for (const q of team) {
      keys(g, q, 702, 118, 0)
      assert.ok(use(g, q))
    }
    assert.equal(g.map.episode, campaign.next(16))
    console.log(n + ' 人用时 ' + g.elapsed.toFixed(1) + ' 秒')
    recordPace(94, g.players.length, g.elapsed)
    assert.ok(g.elapsed > 1200 && g.elapsed < 1800, g.elapsed)
  })
