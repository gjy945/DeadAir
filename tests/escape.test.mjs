import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { record } from '../public/districts.js'
import { escapes, shortcut } from '../public/escape.js'
import { near, point, path, walkable } from '../public/levels.js'

for (const [level, route] of escapes.entries())
  test('应急路线 · ' + route.name + ' · 从主场景撤离并能读档', () => {
    const g = new Game({ level, solo: true, crossroads: true })
    const p = g.add('陈工')
    const send = (type, fields = {}) => g.input(p, { type, level, ...fields })
    send('start')
    send('ready')
    g.sleep = 2000
    const s = g.state,
      m = g.landmarks
    const tick = (n = 1) => {
      for (let j = 0; j < n; j++) g.tick(1 / 30)
    }
    const go = (key) => {
      const o = m[key]
      const q = point(o.i, o.j)
      assert.ok(path(g.map, g.map.spawn, q), '不可达 ' + key)
      Object.assign(p, q, { yaw: Math.atan2(q.x - o.x, q.z - o.z), pitch: -0.55, immune: 0, gait: 0 })
      assert.equal(near(g.map, p)?.id, o.id)
    }
    const use = (key, type = 'use') => {
      go(key)
      send(type)
      tick(6)
    }
    switch (level) {
      case 0:
        use(1)
        go('G')
        send('redial', { id: s.redial })
        tick()
        break
      case 1:
        use(1)
        use(2, 'pulse')
        assert.ok(s.blackout)
        break
      case 2:
        for (const key of [2, 3, 1]) {
          go(key)
          tick(58)
        }
        assert.equal(g.enemy.active, false)
        break
      case 3:
        use(3, 'knock')
        go(2)
        tick()
        break
      case 4:
        for (const key of [2, 4]) {
          go(key)
          p.light = true
          tick(240)
          p.light = false
          tick(240)
        }
        break
      case 5:
        use('D')
        go(3)
        tick()
        break
      case 6:
        go(1)
        send('keys', { low: true })
        tick(23)
        go(3)
        tick()
        break
      case 7:
        use(3, 'knock')
        use('H')
        tick(125)
        send('use')
        tick(7)
        break
      case 8: {
        use(1)
        const lane = g.map.paths.find(
          (a) =>
            a.i < g.map.core.w - 1 &&
            a.j > 5 &&
            a.j < 20 &&
            Math.abs(a.i - m[1].i) < 4 &&
            Array.from({ length: 60 }, (_, j) => walkable(g.map, a.x, a.z + j * 0.1, 0.26, false)).every(
              Boolean,
            ),
        )
        assert.ok(lane)
        Object.assign(p, { x: lane.x, z: lane.z, yaw: 0 })
        for (let k = 0; k < 48; k++) {
          send('keys', { yaw: 0, fwd: -1, run: true })
          tick()
        }
        break
      }
      case 9:
        for (const key of [3, 1, 2]) use(key, 'light')
    }
    assert.equal(s.escape.step, route.steps.length, JSON.stringify(s.escape))
    send('keys', { fwd: 0 })
    go(route.exit)
    assert.ok(shortcut(g.map, s, near(g.map, p)))
    const saved = record(g.snapshot())
    const resume = new Game({ level, save: saved, crossroads: true })
    assert.equal(resume.state.escape.step, s.escape.step)
    tick(7)
    send('use')
    assert.ok(g.phase === 'end' || g.idx === level + 1)
  })
