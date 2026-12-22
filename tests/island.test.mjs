import { recordPace } from './route-pace.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { record } from '../public/districts.js'
import { campaign, walkable } from '../public/levels.js'
import {
  posts,
  tower,
  angle,
  wrap,
  detour,
  protectedBy,
  place,
  length,
  period,
  TAU,
  rhythm,
  compass,
  missing,
  cut,
  corner,
} from '../public/island.js'
const dt = 1 / 30
function enter(count, save) {
  const g = new Game({ level: 24, continuous: true, crossroads: true, solo: count === 1, save })
  if (!save) g.reseed(3829461 * count)
  const team = Array.from({ length: count }, (_, i) => g.add('队员' + i))
  g.input(team[0], { type: 'start' })
  for (const p of team) g.input(p, { type: 'ready', level: 24 })
  return { g, team, m: g.map, s: g.state, q: g.state.island }
}
const use = (g, p, target = focusAction(g.map, p, g.state)?.target) =>
  request(g, p, { level: 24, type: 'use', target })
const look = (p, o) => Math.atan2(p.x - o.x, p.z - o.z)
for (let count = 1; count <= 4; count++)
  test(count + ' 人穿过扫灯，交接电台，引开守墓人，关闭灯塔', () => {
    const { g, s, m, team, q } = enter(count),
      seed = s.nonce
    const log = () =>
      [
        s.done.length,
        g.elapsed.toFixed(2),
        team[0].x,
        team[0].z,
        angle(team[0]),
        q.angle,
        team[0].exposure,
      ].join(',')
    function step(to, go = false, low = false) {
      for (const a of team) {
        if (a.pinned) use(g, a)
        const dest = go ? detour(m, a, to) : to
        g.input(a, {
          type: 'keys',
          level: 24,
          yaw: look(a, dest),
          pitch: 0,
          run: true,
          fwd: +(go && length(a, to) > 0.136),
          low,
        })
      }
      g.tick(dt)
      if (g.deaths) assert.fail('死亡 ' + log())
    }
    function walk(o) {
      for (let j = 0; j < 2700; j++) {
        if (team.every((a) => length(a, o) < 0.17)) return
        step(o, true)
      }
      assert.fail('碰撞 ' + log() + ' → ' + [o.x, o.z])
    }
    function cross(a, b) {
      const d = length(a, b)
      // Allow time to circle around the end of a wall on radial legs.
      const lead = wrap(angle(b) - angle(a))
      const risk = (TAU / period) * ((d + 12) / 3.65 + 1.4) - lead
      if (protectedBy(m, team[0]) && q.off <= q.time && !q.ruined) {
        for (let i = 0; i < 1100; i++) {
          const t = (angle(team[0]) - q.angle + 0.09 + 2 * TAU) % TAU
          if (t > risk + 0.2) break
          step(b)
        }
      }
      walk(b)
    }
    for (let n = 0; n <= 13; n++) {
      const a = posts[n],
        p = team[n % count]
      if (!n) walk(a)
      const leg = m.legs[n]
      for (let j = 1; j < leg.length; j++) cross(leg[j - 1], leg[j])
      const press = (k = 0, aim, actor = p) => {
        const o = m.items.find((o) => o.n === n && o.k === k)
        walk(o)
        for (let i = 0; i < 6; i++) step(aim || o, false, n === 4)
        assert.equal(focusAction(m, actor, s)?.o?.id, o.id, '目标 ' + log())
        assert.ok(use(g, actor))
      }
      if (n === 13) {
        for (const v of team) press(0, undefined, v)
        break
      }
      if (n === 6) for (const k of rhythm(seed)) press(k)
      else
        press(
          n === 2 ? missing(seed) : n === 8 ? compass(seed) : 0,
          n === 1 ? tower : n === 5 ? posts[0] : undefined,
        )
      if (n === 9) {
        walk(place(a.x + 10, a.z))
        for (let i = 0; i < 1450 && s.done.length === 9; i++) step(a)
        walk(a)
      }
      if (n === 11) for (let i = 0; i < 1900 && s.done.length === 11; i++) step(a)
      assert.equal(s.done.length, n + 1, '进度 ' + log())
    }
    console.log(count + ' 人 ' + g.elapsed.toFixed(1) + ' 秒')
    assert.equal(g.map.episode, campaign.next(24))
    recordPace(97, g.players.length, g.elapsed)
    assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800)
  })
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { jump } from '../public/levels.js'
import { islandTick } from '../src/island.mjs'
test('从日落沙滩到灯塔，逐处重载，校验进度、接地和半段回电', () => {
  const { g } = enter(1)
  assert.equal(campaign.next(23), 24)
  const save = record(g.snapshot())
  for (let j = 0; j <= 13; j++) {
    const done = Array.from({ length: j }, (_, i) => i + 1)
    const { q, m, s, team } = enter(2, { ...save, done, island: { time: 701, reply: [1, 0], angle: 2.3 } })
    assert.deepEqual(s.done, done)
    assert.deepEqual(q.reply, j === 6 ? [1, 0] : [])
    assert.equal(s.open, j === 13)
    assert.equal(q.ruined, s.open)
    assert.equal(q.time, 701)
    if (j === 12) assert.ok(q.off > q.time + 90)
    for (const a of team) assert.ok(walkable(m, a.x, a.z, 0.24, false, a.baseY), '落点 ' + j)
  }
  assert.deepEqual(enter(1, { ...save, done: [1, 3] }).s.done, [])
})
test('墙外扫光致死，墙后和沉船接收站安全，眼高和墙端决定遮挡', () => {
  const {
    m,
    s,
    g,
    team: [a, b],
    q,
  } = enter(2)
  const w = m.walls[0]
  Object.assign(a, place(w.x + w.nx * 2, w.z + w.nz * 2), { immune: 0 })
  Object.assign(b, place(w.x - w.nx * 2, w.z - w.nz * 2), { immune: 0 })
  assert.equal(protectedBy(m, a), true)
  assert.equal(protectedBy(m, b), false)
  assert.equal(protectedBy(m, { ...a, lift: 5 }), false)
  assert.ok(protectedBy(m, m.spawn))
  assert.ok(cut(w, a, b))
  q.angle = angle(b) - 0.04
  for (let i = 0; i < 31; i++) g.tick(dt)
  assert.ok(b.out && b.spectator)
  assert.ok(!a.down && !a.out)
  assert.equal(g.deaths, 1)
  assert.ok(!m.around(posts[5].x, posts[5].z).some((w) => cut(w, posts[5], posts[0])))
})
test('食尸鬼背后不可见，正对目标接近后锁住，挣脱立即生效，过时的 F 不再触发', () => {
  const {
    m,
    s,
    g,
    team: [p],
    q,
  } = enter(1)
  s.done = [1, 2]
  const a = q.shades[0]
  Object.assign(a, place(817, 819), { yaw: 0 })
  Object.assign(p, place(817, 820), { immune: 0 })
  islandTick(g, dt)
  assert.equal(p.pinned, undefined)
  a.yaw = Math.PI
  islandTick(g, dt)
  assert.equal(p.pinned, 1)
  assert.equal(jump(m, p, {}), false)
  const target = focusAction(m, p, s).target
  assert.ok(use(g, p))
  assert.equal(q.gripped, 0)
  assert.equal(p.pinned, undefined)
  assert.equal(use(g, p, target), undefined)
  assert.equal(g.deaths, 0)
})
test('视线断开后继续追最后位置，绕墙不穿过，抓住不挣脱时转灯捕获', () => {
  const {
    g,
    m,
    team: [p],
    q,
    s,
  } = enter(1)
  s.done = [1, 2]
  const a = q.shades[0],
    w = m.walls[0]
  const far = corner(w, 1, 1)
  const near = corner(w, 1, -1)
  Object.assign(a, near, { yaw: look(near, far) })
  Object.assign(p, far, { immune: 0 })
  q.angle = angle(p) + 1
  islandTick(g, dt)
  assert.equal(a.mode, 'hunt')
  Object.assign(p, place(w.x + w.nx * 1.4, w.z + w.nz * 1.4))
  for (let i = 0; i < 21; i++) {
    const last = { ...a }
    islandTick(g, dt)
    assert.ok(length(last, a) < 0.073)
    assert.ok(!m.collision(a.x, a.z))
  }
  assert.equal(a.mode, 'hunt')
  Object.assign(p, place(826, 824))
  Object.assign(a, place(826, 824.86), { yaw: 0 })
  islandTick(g, dt)
  assert.equal(p.pinned, 1)
  for (let i = 0; i < 110; i++) islandTick(g, dt)
  assert.equal(g.deaths, 1)
  assert.equal(q.gripped, 0)
})
test('核对网上素材、来源许可和安装文件的摘要', () => {
  const dir = new URL('../public/island/', import.meta.url)
  const db = JSON.parse(readFileSync(new URL('sources.json', dir)))
  assert.deepEqual(
    Object.keys(db).sort(),
    readdirSync(dir)
      .filter((k) => k !== 'sources.json')
      .sort(),
  )
  assert.equal(Object.keys(db).length, 40)
  for (const [name, d] of Object.entries(db)) {
    const bytes = readFileSync(new URL(name, dir))
    assert.match(d.source, /^https:\/\/(tevy.dev|polyhaven.com|svs.gsfc.nasa.gov)\//)
    assert.equal(d.license, name === 'lroc.jpg' ? 'NASA media guidelines' : 'CC0-1.0')
    assert.equal(createHash('sha256').update(bytes).digest('hex'), d.sha256, name)
    if (name.endsWith('.glb')) {
      assert.equal(bytes.toString('utf8', 0, 4), 'glTF')
      assert.equal(bytes.readUInt32LE(8), bytes.length)
    }
  }
})
test('电台持有人掉线后可以接续，远程、过期和重复目标无效', () => {
  const {
    g,
    m,
    s,
    q,
    team: [a, b],
  } = enter(2)
  const o = m.items.find((o) => o.n === 1)
  Object.assign(b, place(o.x, o.z), { yaw: look(o, tower) })
  q.angle = -0.5
  s.done = [1]
  q.carrier = a.id
  const target = focusAction(m, b, s).target
  assert.equal(use(g, a, target), undefined)
  assert.ok(use(g, b, target))
  assert.equal(s.done.length, 1)
  g.drop(a.id)
  for (let i = 0; i < 7; i++) g.tick(dt)
  assert.ok(use(g, b, target))
  assert.equal(s.done.length, 2)
  assert.equal(q.carrier, b.id)
  assert.equal(use(g, b, target), undefined)
})
test('上一次停灯过期以后仍能再次接地，拉下总闸才永久停灯', () => {
  const {
    g,
    m,
    s,
    q,
    team: [p],
  } = enter(1)
  s.done = Array.from({ length: 12 }, (_, i) => i + 1)
  const o = m.items.find((o) => o.n === 12)
  Object.assign(p, place(o.x, o.z + 1.15), { yaw: 0 })
  q.time = 790
  q.off = 731
  q.angle = angle(posts[11]) - 0.08
  assert.ok(use(g, p))
  assert.equal(s.open, false)
  for (let i = 0; i < 12; i++) g.tick(dt)
  assert.ok(q.off > q.time)
  assert.ok(use(g, p))
  assert.equal(s.open, true)
  assert.equal(q.ruined, true)
  q.time += 150
  const angleBefore = q.angle
  g.tick(dt)
  assert.equal(q.angle, angleBefore)
})
