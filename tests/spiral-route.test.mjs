import test from 'node:test'
import { recordPace } from './route-pace.mjs'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { onStair, side, turns, landings, tideWindow, dialPhase, roadDistance } from '../public/spiral.js'
import { len, near, campaign } from '../public/levels.js'
import { rng } from '../public/districts.js'
const level = 13,
  dt = 1 / 30
function play(count) {
  const g = new Game({ level, solo: count === 1, continuous: true, crossroads: true })
  g.reseed(1717)
  const m = g.map,
    s = g.state,
    team = Array.from({ length: count }, (_, i) => g.add('队员' + i)),
    p = team[0]
  const send = (actor, type, args = {}) => request(g, actor, { type, level, ...args })
  send(p, 'start')
  for (const a of team) send(a, 'ready')
  const f = focusAction(m, p, s)
  send(p, 'pick', { pick: f.item.id, target: f.target })
  assert.equal(p.bag[0], 'lamp')
  const tick = () => {
    g.tick(dt)
    assert.equal(g.deaths, 0, '遇袭 ' + g.time + ' 秒，已完成 ' + s.done)
  }
  function look(a, yaw = 0, pitch = 0) {
    send(a, 'keys', { yaw, pitch, side: 0, fwd: 0 })
  }
  function light(on) {
    if (!!p.light !== on) send(p, 'light')
  }
  function wait(n) {
    for (let i = 0; i < n; i++) tick()
  }
  let escapeUntil = 0,
    flashes = 0
  function walk(x, z, mode = 'walk') {
    const goal = { x, z }

    for (let j = 0; j < 1500; j++) {
      const dog = [g, ...g.echoes].find(
        (a) =>
          Math.abs(roadDistance(a.enemy) - roadDistance(p)) < 8.5 && Math.abs(a.enemy.baseY - p.baseY) < 2.5,
      )
      const hiding = dog?.enemy.intent === 'retreat'
      const flash = dog && !hiding && g.time > escapeUntil
      const run = hiding || mode === 'run' || (dog && g.time < escapeUntil)
      const aimed = team.filter((a) => !a.out && len(a, goal) > (run ? 0.14 : 0.08))
      if (!aimed.length) {
        for (const a of team) look(a)
        light(false)
        return
      }
      for (const a of team) {
        if (a.out) continue
        const yaw = Math.atan2(a.x - x, a.z - z)
        if (flash) {
          const e = dog.enemy
          look(a, Math.atan2(a.x - e.x, a.z - e.z), Math.atan2(e.baseY - a.baseY - 0.74, len(a, e)))
        } else send(a, 'keys', { yaw, fwd: aimed.includes(a) ? 1 : 0, side: 0, run, low: mode === 'low' })
      }
      light(!!flash && flashes++ % 12 < 6)
      tick()
      if (dog && !hiding && dog.enemy.intent === 'retreat') {
        escapeUntil = g.time + 12
        flashes = 0
      }
    }
    throw Error('stuck ' + [x, z, g.time, p.x, p.z, p.baseY, p.light, s.done])
  }
  const station = (n, c = 0) => m.items.find((o) => o.n === n && o.channel === c)
  function use(n, c = 0) {
    const o = station(n, c)
    look(p, o.rot)
    assert.equal(near(m, p)?.id, o.id, JSON.stringify([n, c, p.x, p.z, p.yaw]))
    assert.ok(send(p, 'use'))
  }
  for (let i = 1; i <= turns * 4; i++) {
    const a = onStair(i * side)
    walk(a.x, a.z)
    const n = landings.indexOf(i / 4) + 1
    if (!n) continue
    const c = n === 1 ? tideWindow(s.nonce) : 0
    const o = station(n, c)
    if (n === 4) {
      walk(o.x, 39)
      wait(3)
      use(4)
      walk(5.1, 39, 'low')
      use(4, 1)
    } else {
      const x = n === 3 ? 7.8 : o.x
      walk(x, 39)
      walk(x, o.z + (n === 7 ? 4 : 1.36))
      if (n === 1) use(n, c)
      if (n === 2) {
        while (Math.abs(dialPhase(g.time, s.nonce)) >= 0.35) tick()
        use(2)
      }
      if (n === 3) {
        const seq = [1, 2, 3, 4, 5, 6, 7].find(
          (v) => [3, 7, 6].reduce((a, k, i) => (v & (1 << i) ? a ^ k : a), s.flow) === 7,
        )
        for (let k = 0; k < 3; k++)
          if (seq & (1 << k)) {
            walk(station(3, k).x, o.z + 1.36)
            use(3, k)
          }
        walk(x, o.z + 1.36)
      }
      if (n === 5) {
        use(5)
        walk(7.8, 37.52, 'run')
        walk(18.2, 37.52, 'run')
        walk(18.2, station(5, 1).z + 1.36, 'run')
        use(5, 1)
      }
      if (n === 6) {
        use(6)
        while (g.time < s.cable.ready) tick()
        for (let j = 0; j < s.cable.count; j++) {
          use(6)
          wait(8)
        }
        wait(54)
      }
      if (n === 7) {
        look(p)
        light(true)
        wait(78)
        light(false)
      }
      walk(n === 5 ? 18.2 : x, 39)
    }
    assert.ok(s.done.includes(n), JSON.stringify([n, g.time, s.done]))
    walk(26, 39)
  }
  walk(4.9, 39)
  for (const a of team)
    if (!a.out) {
      look(a, Math.PI / 2)
      send(a, 'use')
    }
  assert.equal(g.map.episode, campaign.next(level))
  assert.deepEqual(s.done, [1, 2, 3, 4, 5, 6, 7])
  assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800, String(g.elapsed))
  recordPace(54, count, g.elapsed)
}
for (const count of [1, 2, 3, 4])
  test('Level 54 · ' + count + ' 人走完楼梯，闪灯逼退猎犬、操作七组设备并撤离', (t) => {
    const original = Math.random
    Math.random = rng(1717)
    t.after(() => {
      Math.random = original
    })
    play(count)
  })
