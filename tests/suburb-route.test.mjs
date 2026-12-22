import test from 'node:test'
import { recordPace } from './route-pace.mjs'
import assert from 'node:assert/strict'
import { point, path, center, near, len, campaign, clear } from '../public/levels.js'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
import { focusAction } from '../public/interaction.js'
import { homes, crossStreets } from '../public/villas.js'
import { relayOrder } from '../public/suburb.js'
import { rng } from '../public/districts.js'
const level = 12
function play(count, seed) {
  // Solo keeps a wider berth. The group sprints together after a successful flash.
  const range = count === 1 ? 11.97 : 10
  const sprint = count === 1 ? 4 : 11
  const g = new Game({ level, solo: count === 1, continuous: true, crossroads: true })
  g.reseed(seed)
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
  const fled = new Map()
  const threat = () =>
    [g, ...g.echoes].find(
      (a) =>
        a.enemy.active &&
        !(fled.get(a.enemy) > g.time) &&
        len(a.enemy, p) < (count > 1 && a.enemy.intent === 'flee' ? 14 : range) &&
        clear(m, p, a.enemy),
    )
  function look(a, yaw = 0, pitch = 0) {
    send(a, 'keys', { yaw, pitch, side: 0, fwd: 0 })
  }
  function light(on) {
    if (!!p.light !== on) send(p, 'light')
  }
  function tick() {
    g.tick(1 / 30)
    assert.equal(g.deaths, 0, 'caught at ' + g.time)
  }
  function wait(n) {
    for (let i = 0; i < n; i++) tick()
  }
  let road = 80
  function travel(dest) {
    const route = path(m, p, dest)
    assert.ok(route)
    for (const q of route) {
      let i = 0
      while (team.some((a) => len(a, q) > 0.098)) {
        if (++i > 8000)
          throw Error(
            'stuck ' +
              JSON.stringify([
                threat()?.enemy,
                p.light,
                p.bag,
                p.x,
                p.z,
                q,
                s.done,
                team.map((a) => [a.x, a.z]),
              ]),
          )
        const enemy = threat()?.enemy
        const dash = [...fled].some(([e, t]) => t > g.time && (count > 1 || len(p, e) < 10))
        if (enemy?.intent === 'flee') fled.set(enemy, g.time + sprint)
        for (const a of team) {
          if (enemy)
            look(
              a,
              Math.atan2(a.x - enemy.x, a.z - enemy.z),
              Math.atan2((enemy.baseY || 0) - (a.baseY || 0) - 0.74, len(a, enemy)),
            )
          else
            send(a, 'keys', {
              yaw: Math.atan2(a.x - q.x, a.z - q.z),
              side: 0,
              run: dash,
              fwd: len(a, q) > 0.098 ? 1 : 0,
            })
        }
        light(!!enemy && i % 12 < 6)

        tick()
      }
    }
    for (const a of team) look(a)
    light(false)
    wait(2)
  }
  for (const n of [...relayOrder(seed), 0]) {
    const o = m.items.find((o) => o.n === n)
    const h = homes.find((h) => h.radio === n)
    if (n) {
      const dest = h.i + h.f * 6
      if (dest !== road) {
        const cost = (j) => Math.abs(center(j) - p.z) + Math.abs(center(j) - center(h.j))
        // 两人队绕开通往第三台电台的猎犬巡逻路口，改走次近的横街。
        const crossing = count === 2 && n === 3 ? 1 : 0
        const cross = crossStreets.slice().sort((a, b) => cost(a) - cost(b))[crossing]
        travel(point(road, cross))
        travel(point(dest, cross))
        road = dest
      }
      travel(point(road, h.j))
    }
    travel({ ...point(o.i, o.j), baseY: o.baseY || 0 })
    if (!n) {
      for (const a of team) send(a, 'use')
      break
    }
    assert.equal(near(m, p)?.n, n)
    if (n === 6) light(true)
    send(p, 'use')
    if (n === 9) {
      for (let i = 0; !s.done.includes(n) && i < 7; i++) {
        wait(8)
        send(p, 'use')
      }
    }
    if (n === 8) {
      for (let i = 0; i < 4 && !s.done.includes(8); i++) {
        if (i) send(p, 'use')
        wait(124)
      }
    }
    if ([10, 11].includes(n)) {
      const count = s.replyKey.count
      wait(Math.ceil((count * 0.49 + 0.2) * 30))
      for (let j = 0; j < count; j++) {
        send(p, 'use')
        wait(8)
      }
      wait(44)
    }
    light(false)
    assert.ok(s.done.includes(n), 'missed ' + n + ' at ' + s.done)
    travel(point(road, h.j))
  }
  assert.equal(g.map.episode, campaign.next(level))
  assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800, String(g.elapsed))
  recordPace(9, count, g.elapsed)
}
for (const count of [1, 2, 3, 4])
  test('Level 9 · ' + count + ' 人沿街追踪电台、避犬、录音与撤离', (t) => {
    const original = Math.random
    Math.random = rng(1717)
    t.after(() => {
      Math.random = original
    })
    play(count, 1717)
  })
