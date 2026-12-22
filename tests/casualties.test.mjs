import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { lose } from '../src/phenomena.mjs'
import { request } from '../src/actions.mjs'
import { point, len, clear, walkable } from '../public/levels.js'
import { focusItem } from '../public/supplies.js'
import { safePoint } from '../src/operations.mjs'
import { Sound } from '../public/audio.js'

function party(level, n = 3) {
  const g = new Game({ level, crossroads: true })
  for (let i = 0; i < n; i++) g.add(String(i))
  g.input(g.players[0], { type: 'start' })
  for (const p of g.players) {
    g.input(p, { type: 'ready', level })
    p.immune = 0
  }
  g.sleep = 999
  return g
}
test('十二关整包散落，快捷栏和背包合计十二件，编号不与关内补给冲突', () => {
  for (let i = 0; i < 12; i++) {
    const g = party(i),
      p = g.players[0]
    p.bag.fill('water')
    p.bag[0] = 'lamp'
    p.light = true
    request(g, p, { type: 'item', level: i })
    assert.ok(lose(g, p, '遇难'))
    assert.ok(!lose(g, p, '重复'))
    assert.ok(!p.pending && !p.gesture && !p.light && p.bag.every((v) => !v) && p.out && p.spectator)
    const { drops, remains } = g.state
    assert.equal(drops.length, 12)
    assert.equal(remains[0].parts.length, 6)
    assert.equal(new Set(drops.map((o) => o.id)).size, 12)
    assert.ok(
      drops.every(
        (o) => typeof o.id === 'string' && clear(g.map, p, o) && walkable(g.map, o.x, o.z, 0.12, false),
      ),
    )
  }
})
test('两人同时拾取只有一人拿到，团灭归还剩余遗物，全员共用存档点', () => {
  const g = party(0),
    [p, q, r] = g.players
  p.bag[0] = 'lamp'
  p.bag[7] = 'bar'
  p.taken = 1
  g.state.anchor = g.map.hub.id
  Object.assign(p, point(g.map.hub.i, g.map.hub.j))
  lose(g, p, '遇难')
  const [a] = g.state.drops
  for (const who of [q, r]) {
    Object.assign(who, { x: p.x, z: p.z, yaw: Math.atan2(p.x - a.x, p.z - a.z), pitch: -0.72, taken: 31 })
    assert.equal(focusItem(g.map, who, g.state).id, a.id)
  }
  // 两台机器先瞄准同一件遗物，再依次送达拾取请求。
  for (const who of [q, r]) request(g, who, { type: 'pick', pick: a.id, level: 0 })
  assert.equal(g.state.drops.length, 1)
  for (let i = 0; i < 22; i++) g.tick(1 / 30)
  assert.equal(g.state.drops.length, 1)
  assert.equal(q.bag[0], 'lamp')
  assert.equal(q.taken, 31)
  assert.ok(r.bag.every((v) => !v))
  for (const who of [q, r]) lose(g, who, '遇难')
  g.tick(0.03)
  assert.ok(g.wipeAt > g.time)
  assert.ok(g.players.every((p) => p.spectator))
  for (let i = 0; i < 99; i++) g.tick(1 / 30)
  assert.equal(g.state.drops.length + g.state.remains.length, 0)
  assert.ok(g.players.every((p) => !p.out && !p.spectator && len(p, safePoint(g)) < 1.4))
  assert.equal(q.bag[0], 'lamp')
  assert.equal(p.bag[7], 'bar')
  assert.equal(p.bag[0], null)
  assert.equal(p.taken, 1)
})
test('最后的幸存者在同伴已撤离时死亡，正常换层', () => {
  const g = party(2, 2),
    [p, q] = g.players
  g.evacuate(p)
  lose(g, q, '遇难')
  g.tick(0.04)
  assert.equal(g.idx, 3)
  assert.ok(!g.wipeAt && !g.state.remains.length)
})
test('普通冲刺和起落只播鞋声，力竭恢复才播放呼吸且能立刻停止', () => {
  const sound = new Sound({}),
    events = []
  sound.ctx = { currentTime: 10 }
  sound.bed = { gain: { setTargetAtTime() {} } }
  sound.play = (key) => {
    events.push(key)
    return { stop: () => events.push('stop') }
  }
  const p = { id: 1, gait: 3, stamina: 0.5 }
  const tick = () => sound.actionSound({ idx: 0 }, p, 10, () => true, { field: {} }, 1)
  tick()
  p.jumps = 1
  tick()
  p.landings = 1
  tick()
  assert.deepEqual(events, ['step', 'step'])
  Object.assign(p, { gait: 0, tired: true, stamina: 0.1 })
  tick()
  tick()
  p.tired = false
  tick()
  assert.deepEqual(events.slice(2), ['breath', 'stop'])
  const bridge = { idx: 5, l: { aerie: true } }
  for (const counter of ['jumps', 'landings']) {
    p[counter]++
    sound.actionSound(bridge, p, 10, () => true, { field: {} }, 1)
  }
  assert.deepEqual(events.slice(4), ['woodFoot', 'woodFoot'])
})
