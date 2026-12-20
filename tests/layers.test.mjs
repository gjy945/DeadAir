import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, levels, len, point, path, flood, walkable, clear } from '../public/levels.js'
import { threatPresent, layers } from '../public/layers.js'
import { waterDepth, phaseAt, carAt } from '../public/features.js'
import { record, fieldState } from '../public/districts.js'
import { noteSites, orderText } from '../public/notices.js'
import { rowCenters, deck } from '../public/theatre.js'
import { Game } from '../src/game.mjs'
import { advance } from '../src/operations.mjs'
import { readStation, checked, strength } from '../src/team.mjs'
import { useFeature, environment, signals } from '../src/phenomena.mjs'
import { choose } from './operator.mjs'
function session(level, n = 1) {
  const g = new Game({ level, solo: n === 1 })
  const all = Array.from({ length: n }, (_, i) => g.add('试线员 ' + i))
  g.input(all[0], { type: 'start' })
  for (const p of all) g.input(p, { type: 'ready', level })
  return g
}
function sector(g, index) {
  g.map.setStage(index)
  g.state.stage = index
  g.state.field = fieldState(g.map.zones[index])
}
function setup(g, site, p = g.players[0]) {
  Object.assign(p, point(site.i, site.j), {
    yaw: Math.atan2(point(site.i, site.j).x - site.x, point(site.i, site.j).z - site.z),
  })
}
test('各关均使用收录过的 Level 名，附原页、本站论坛和署名。分区入口和每一台设备都附纸质线索', (t) => {
  assert.deepEqual(
    layers.map((l) => l.number),
    [0, 3, 37, 35, 109, 115, 2, 5, 74, 6],
  )
  let total = 0,
    posted = 0
  for (const [i, l] of levels.entries()) {
    assert.match(l.title, /^Level [0-9]+ · .+$/)
    assert.equal(l.title, l.layer.label)
    assert.ok(l.layer.source.endsWith('/level-' + l.layer.number))
    assert.ok(l.layer.author && l.layer.translator)
    assert.match(l.layer.forum, /wikidot\.com\/forum\/t-\d+\/level-\d+$/)
    assert.match(l.layer.publicForum, /^https:\/\/backrooms-wiki\.wikidot\.com\/forum\/t-\d+\/level-\d+$/)
    assert.ok(l.layer.publicForum.endsWith('/level-' + l.layer.number))
    const map = layout(i),
      notes = noteSites(map)
    assert.equal(notes.filter((n) => n.large).length, 9)
    for (let j = -1; j < 8; j++) {
      const found = notes.find((n) => n.index === j && n.large)
      assert.ok(found && found.score < 16, '入口视线不通 ' + [l.title, j])
      const text = orderText(map, j).join('')
      assert.ok(text.length > 12 && !text.match(/undefined|NaN/))
      if (j >= 0)
        for (const o of map.zones[j].sites) assert.ok(notes.some((n) => n.i === o.i && n.j === o.j && !n.large))
    }
    total += map.paths.length
    posted += notes.length
  }
  t.diagnostic(total + ' 个可站立格，' + posted + ' 个纸面线索位置')
})
test('八道分区闸逐段限制可达范围。每区入口、装置与末端出口均可步行到达', () => {
  for (let i = 0; i < 10; i++) {
    const m = layout(i)
    assert.equal(m.zones.length, 8)
    for (let n = -1; n < 8; n++) {
      m.setStage(n)
      const go = flood(m, m.spawn)
      const within = (o) => go.seen[o.j * m.w + o.i] === go.epoch
      for (const z of m.zones) {
        assert.equal(within(z.gate), z.no <= n)
        for (const o of z.sites) assert.equal(within(o), z.no <= n)
      }
      assert.equal(within(m.exit), n === 7)
    }
    const tasks = new Set(m.zones.map((z) => z.task.type))
    assert.equal(tasks.size, 8)
    for (const z of m.zones) assert.equal(z.sites.length, z.task.labels.length)
  }
})
test('相邻接缝可双向切出，池水随深浅改变，宁静区不刷实体', () => {
  const g = session(0, 2),
    p = g.players[0]
  sector(g, 0)
  const first = g.map.features.list[0],
    other = g.map.features.list[first.pair]
  setup(g, first)
  assert.ok(useFeature(g, p))
  assert.ok(len(p, point(other.i, other.j)) < 0.01)
  assert.equal(first.id, other.pair)
  assert.ok(p.splice > 0.5)
  for (let i = -1; i <= 8; i++) {
    assert.equal(threatPresent(0, i), false)
    assert.equal(threatPresent(2, i), false)
    for (const idx of [3, 5, 8, 9]) assert.equal(threatPresent(idx, i), false)
    for (const idx of [1, 4, 6, 7]) assert.equal(threatPresent(idx, i), true)
  }
  const pool = session(2),
    w = pool.map.paths.find((a) => waterDepth(a.x, a.z) > 0.75)
  const swimmer = pool.players[0]
  setup(pool, w, swimmer)
  swimmer.immune = 0
  swimmer.low = true
  environment(pool, swimmer, 3)
  const strain = swimmer.strain
  assert.ok(strain > 0)
  swimmer.low = false
  environment(pool, swimmer, 1)
  assert.ok(swimmer.strain < strain)
})
test('低管只容蹲行。防火门挡住视线和追击，不能夹住玩家，开门状态随存档恢复', () => {
  const plant = layout(1),
    pipe = plant.features.list[0]
  assert.ok(walkable(plant, pipe.x, pipe.z, 0.2, true))
  assert.ok(!walkable(plant, pipe.x, pipe.z, 0.2, false))
  const g = session(4)
  sector(g, 0)
  const map = g.map,
    p = g.players[0],
    d = map.features.doors[0]
  const a = { x: d.x - d.dx * 1.52, z: d.z - d.dz * 1.52 }
  const b = { x: d.x + d.dx * 1.52, z: d.z + d.dz * 1.52 }
  Object.assign(p, a, { yaw: Math.atan2(-d.dx, -d.dz) })
  assert.equal(clear(map, a, b), false)
  assert.ok(useFeature(g, p))
  assert.equal(clear(map, a, b), true)
  const saved = JSON.parse(JSON.stringify(record(g.snapshot())))
  const resumed = new Game({ level: 4, save: saved, solo: true })
  assert.equal(clear(resumed.map, a, b), true)
  Object.assign(p, { x: d.x, z: d.z })
  useFeature(g, p)
  assert.ok(g.state.doors.includes(d.number))
  Object.assign(p, a)
  useFeature(g, p)
  assert.equal(clear(map, a, b), false)
})
test('停车场两秒预警后车辆经过。电弧有前兆，蒸汽能积热，留声机不会诱导趋光的飞蛾', () => {
  const g = session(3),
    lane = g.map.features.lanes[0]
  const signal = { id: lane.id, at: 0 }
  assert.equal(carAt(lane, signal, 2.3).d, 0)
  assert.ok(carAt(lane, signal, 2.5).d > 0)
  const p = g.players[0]
  sector(g, lane.sector)
  g.state.car = signal
  g.time = 3.5
  const car = carAt(lane, signal, g.time)
  Object.assign(p, { x: car.x, z: car.z, immune: 0 })
  signals(g)
  assert.ok(p.down > 0)
  for (const i of [5, 6]) {
    const sessionGame = session(i),
      m = sessionGame.map,
      a = m.features.list[0],
      q = sessionGame.players[0]
    setup(sessionGame, a)
    const t = i === 5 ? 6.1 : 8.8
    assert.equal(phaseAt(a, 2 * t - a.offset + 0.53), 'warn')
    sessionGame.time = 2 * t - a.offset + 1.66
    environment(sessionGame, q, 0.32)
    assert.ok(q.strain > 0)
  }
  const inn = session(7),
    gram = inn.map.features.list[0]
  setup(inn, gram)
  assert.ok(useFeature(inn, inn.players[0]))
  assert.equal(inn.state.recordPlayer.id, gram.id)
  assert.equal(inn.patrol, null)
  assert.equal(inn.state.beacon, undefined)
})
test('Level 74 有二十排座位与八处侧门。Level 6 的灯键只能切换回声测距', () => {
  const m = layout(8)
  assert.equal(rowCenters.length, 20)
  assert.ok(rowCenters.every((q, i) => i === 0 || q > rowCenters[i - 1] + 1.2))
  for (const x of [5, 17]) assert.equal(m.grid.slice(2, 24).filter((s) => s[x] === '.').length, 4)
  const front = m.items.find((a) => a.n === 1)
  assert.ok(deck(front.x, front.z) > 0.5)
  assert.ok(path(m, m.spawn, front))
  const g = session(9),
    p = g.players[0]
  assert.ok(p.sonar)
  g.input(p, { type: 'light', level: 9 })
  assert.equal(p.sonar, false)
  assert.equal(p.light, false)
})
test('每位玩家都要校验接通点，等待可被断线或补齐读数解除。中途加入下一分区起参加', () => {
  const g = session(0, 2),
    [a, b] = g.players
  advance(g)
  const z = g.map.zones[0]
  g.state.field.used = [0, 1, 2]
  for (const site of z.sites) {
    setup(g, site, a)
    readStation(g, a)
  }
  assert.equal(checked(g), false)
  advance(g)
  assert.ok(g.state.waiting)
  assert.equal(g.state.stage, 0)
  const c = g.add('后来者')
  g.input(c, { type: 'ready', level: 0 })
  assert.ok(c.visitor)
  for (const site of z.sites) {
    setup(g, site, b)
    readStation(g, b)
  }
  g.tick(1 / 30)
  assert.equal(g.state.stage, 1)
  assert.equal(c.visitor, false)
  assert.ok(g.players.every((p) => p.scan === 0))
  g.state.field.used = [0, 1, 2]
  a.scan = 7
  b.scan = 7
  advance(g)
  assert.ok(g.state.waiting)
  g.drop(c.id)
  assert.equal(g.state.stage, 2)
})
test('多人存在独立追踪目标和共享闪光冷却。单路休眠不冻结其他实体', () => {
  const g = session(1, 4)
  assert.equal(strength(g), 3)
  g.sleep = 50
  g.tick(1 / 30)
  assert.equal(g.echoes.length, 3)
  for (const a of g.echoes) a.sleep = 0
  for (const p of g.players) p.immune = 0
  g.tick(1 / 30)
  assert.deepEqual(
    g.echoes.map((a) => a.enemy.focus),
    [2, 3, 4],
  )
  assert.ok(g.echoes.every((a) => a.enemy.active))
  g.input(g.players[1], { type: 'pulse', level: 1 })
  assert.ok(g.players.every((p) => p.capacitor === 66))
  g.input(g.players[2], { type: 'pulse', level: 1 })
  assert.equal(g.players[2].flash, 0)
})
test('断线恢复能重建随机读数、倒计时、现场电路、冷却与可通行范围', () => {
  for (let i = 0; i < 10; i++) {
    const g = session(i),
      m = g.map
    const z = m.zones.find((a) => a.task.family)
    sector(g, z.no)
    const p = g.players[0]
    setup(g, z.sites[0])
    g.input(p, { type: 'use', level: i })
    g.input(p, { type: 'pulse', level: i })
    for (let j = 0; j < 180 && !g.state.field.used.length; j++) {
      g.time += 0.21
      const value = choose(z.task, g.state.field.work[0], g.time)
      if (value) g.input(p, { type: 'solve', level: i, id: z.sites[0].id, value })
    }
    assert.deepEqual(g.state.field.used, [0])
    const saved = JSON.parse(JSON.stringify(record(g.snapshot())))
    const copy = new Game({ level: i, save: saved, solo: true })
    const resumed = copy.add('续接')
    assert.ok(len(p, resumed) < 0.45)
    assert.equal(g.answer, copy.answer)
    assert.equal(copy.state.stage, z.no)
    assert.deepEqual(copy.state.field, g.state.field)
    assert.ok(saved.charge > 0)
    assert.equal(resumed.capacitor, saved.charge)
    assert.equal(copy.map.getStage(), z.no)
    const legacy = { ...saved, rev: 2, field: { ...saved.field, dials: [9, 2, 3], bank: [] }, remaining: 83 }
    const migrated = new Game({ level: i, save: legacy })
    assert.equal(migrated.state.stage, z.no)
    assert.deepEqual(migrated.state.field.used, [0])
    assert.equal(migrated.state.deadline, 0)
    if (i === 6) {
      const timed = new Game({ level: i, save: { ...legacy, stage: -1, anchor: -1, done: [1] } })
      assert.equal(timed.state.deadline, 83)
    }
    const invalid = new Game({ level: i, save: { ...saved, anchor: 98276219 } })
    assert.equal(invalid.state.stage, -1)
  }
})

test('Level 35 躲车退到柱子侧面后仍能重算通路和追击目标', () => {
  const map = layout(3)
  map.setStage(3)
  const p = { x: 235.3, z: 182.49388881157654 }
  assert.ok(map.wall(90, 70) && !map.collision(p.x, p.z) && walkable(map, p.x, p.z))
  const target = map.zones[3].sites[3]
  const out = path(map, p, target),
    back = path(map, target, p, true)
  assert.ok(out?.length > 40 && back?.length > 40)
  assert.ok(clear(map, p, out[0]))
  assert.ok(len(out[0], p) < 3 && out[0].z < p.z)
  assert.deepEqual(out[0], back.at(-1))
  assert.ok(out.every((q) => walkable(map, q.x, q.z)))
  assert.equal(path(map, p, point(90, 70)), null)
})

test('两人同时在柜子旁施救，后到的请求不能把施救者关进柜子', () => {
  const g = session(6, 3),
    [a, b, friend] = g.players
  const o = g.map.items.find((o) => o.kind === 'hide' && o.i < g.map.core.w - 1)
  for (const p of g.players) setup(g, o, p)
  friend.down = 6
  const use = { level: 6, type: 'use', rescue: friend.id }
  g.input(a, use)
  assert.equal(friend.down, 0)
  g.input(b, use)
  assert.equal(b.hidden, null)
  g.time += 0.3
  g.input(b, { type: 'use', level: 6 })
  assert.equal(b.hidden, o.id)
})
test('Level 74 送电才允许拉铜环。两人各自从末站返场，绕过乐池走侧阶，最后一人离台才转场', () => {
  const g = session(8, 2),
    m = g.map,
    [first, second] = g.players
  assert.equal(m.hatch.s, 'U')
  const events = []
  g.emit = (ev) => events.push(ev)
  const use = (p, o) => {
    setup(g, o, p)
    g.time += 0.57
    g.input(p, { type: 'use', level: g.idx })
  }
  use(first, m.hatch)
  assert.equal(events.at(-1).sfx, 'lock')
  assert.ok(!first.out)
  m.setStage(8)
  g.state.stage = 8
  g.state.open = true
  for (const p of [first, second]) {
    use(p, m.exit)
    assert.ok(p.backstage && !p.out)
    assert.equal(len(p, point(11, 9)), 0)
    assert.equal(g.idx, 8)
    const route = path(m, p, m.hatch)
    assert.ok(route.length > 6)
    assert.ok(route.some((q) => q.z < 15.6 && q.z >= 13 && (q.x < 8 * 2.6 || q.x >= 15 * 2.6)))
    use(p, m.hatch)
    if (p === first) assert.ok(p.out && g.idx === 8)
  }
  assert.equal(g.idx, 9)
  assert.ok(!first.backstage && !second.backstage)
})
test('Level 35 末站停车异变会避开站立、倒地、复活点与追逐者，读档后保留有效逃生通道', () => {
  const g = session(3, 3),
    [p, q, r] = g.players,
    m = g.map
  const park = m.garage
  assert.equal(park.spots.length, 94)
  const here = (i) => ({ x: park.spots[i].x, z: park.spots[i].z })
  Object.assign(p, here(0))
  Object.assign(q, here(1))
  q.down = 3
  r.safe = here(2)
  Object.assign(g.enemy, here(3))
  sector(g, 7)
  g.state.anchor = m.zones[7].sites[1].id
  advance(g)
  assert.ok(g.state.open)
  const except = g.state.fleet.except
  for (let i = 0; i < 4; i++) {
    assert.ok(except.includes(i))
    assert.ok(walkable(m, here(i).x, here(i).z))
  }
  let count = 0
  for (const b of park.spots)
    if (b.on) {
      count++
      assert.ok(!walkable(m, b.x, b.z))
      assert.ok(m.blocked[b.cells[0]] && m.blocked[b.cells[1]])
    }
  assert.ok(count > 80)
  for (const u of [p, q, r.safe, g.enemy]) assert.ok(path(m, u, m.exit))
  const reach = flood(m, m.spawn)
  assert.equal(reach.count, m.paths.length - count * 2)
  const save = record(g.snapshot())
  const loaded = new Game({ level: 3, save })
  assert.ok(loaded.state.open && loaded.state.fleet)
  assert.equal(flood(loaded.map, loaded.map.spawn).count, m.paths.length - park.spots.length * 2)
  const mate = loaded.add('观察员')
  assert.ok(walkable(loaded.map, mate.x, mate.z))
  assert.ok(path(loaded.map, mate, loaded.map.exit))
  park.setFleet(null)
  assert.equal(flood(m, m.spawn).count, m.paths.length)
})
test('Level 0 末站的切出接缝与实际出口同一坐标，只有同区折返墙可以往返', () => {
  const m = layout(0)
  const cut = m.features.list.find((a) => a.kind === 'breach')
  assert.equal(len(cut, m.exit), 0)
  assert.equal(m.exit.label, '切出点')
  for (const a of m.features.list.filter((q) => q.kind === 'fold')) {
    const other = m.features.list[a.pair]
    assert.ok(a.sector === other.sector && a.id === other.pair)
  }
})
test('墙面监看、剧院海报、售卖机和浮雕避开所有线索，柜体占地不穿可行走中心', () => {
  for (const [index, props] of [
    [1, { screen: 8 }],
    [4, { screen: 8, pulse: 16 }],
    [5, { screen: 8 }],
    [7, { face: 24 }],
    [8, { poster: 24, corn: 16 }],
    [9, { tempt: 8 }],
  ]) {
    const m = layout(index)
    const displays = m.features.list.filter((a) => a.prop),
      signs = noteSites(m)
    const tally = {}
    for (const a of displays) {
      tally[a.kind] = (tally[a.kind] || 0) + 1
      assert.ok(!signs.some((q) => q.i === a.i && q.j === a.j), '遮挡交班纸')
      const p = point(a.i, a.j)
      assert.ok(walkable(m, p.x, p.z))
      if (['screen', 'corn'].includes(a.kind)) assert.ok(!walkable(m, a.x + a.dx * 0.3, a.z + a.dz * 0.3))
    }
    assert.deepEqual(tally, props)
  }
  const pool = layout(2)
  for (const v of noteSites(pool)) {
    const d = waterDepth(v.x + Math.sin(v.turn) * 1.27, v.z + Math.cos(v.turn) * 1.27)
    assert.ok(Math.abs(1.586 - d - v.y) < 0.06)
    assert.ok(v.y - (v.large ? 0.53 : 0.319) > 0.2)
  }
})
test('Level 6 的陌生开关让按动者的回声暂时消失，保留队友画面和生存状态', () => {
  const game = session(9, 2),
    [p, mate] = game.players
  sector(game, 0)
  const key = game.map.features.list.find((a) => a.kind === 'tempt')
  setup(game, key, p)
  const events = []
  game.emit = (e, to) => events.push({ e, to })
  assert.ok(useFeature(game, p))
  assert.ok(p.deaf > 4 && p.deaf < 5)
  assert.equal(mate.deaf, 0)
  assert.equal(events.at(-1).to, p.id)
  assert.equal(events.at(-1).e.caught, undefined)
  assert.equal(events.at(-1).e.sfx, 'splice')
  assert.equal(game.deaths, 0)
  assert.ok(p.sonar && mate.sonar)
  environment(game, p, 5)
  assert.equal(p.deaf, 0)
})

test('四人从十处入口同时上线或补位时镜头错开，每个落脚点都在可站立的地面', () => {
  for (let i = 0; i < 10; i++) {
    const g = session(i, 4)
    function spaced() {
      for (const p of g.players) {
        assert.ok(walkable(g.map, p.x, p.z, 0.24, false), g.map.l.title)
        for (const q of g.players)
          if (p !== q) assert.ok(len(p, q) > 0.82, g.map.l.title + ' ' + p.id + ' ' + q.id)
      }
    }
    spaced()
    g.drop(g.players[1].id)
    g.add('补位')
    spaced()
  }
})
