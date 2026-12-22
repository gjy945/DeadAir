import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordPace } from './route-pace.mjs'
import { rng } from '../public/districts.js'
import { point, path, len, near, campaign } from '../public/levels.js'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
for (const level of [10, 11])
  for (let n = 1; n <= 4; n++)
    test(
      (level === 10 ? '仓库' : '办公室') + ' ' + n + ' 人熟路冲刺，保留停电、敌人、死亡和撤离判定',
      (t) => {
        const original = Math.random
        t.after(() => {
          Math.random = original
        })
        Math.random = rng(1717)
        const g = new Game({ level, solo: n === 1, continuous: true, crossroads: true })
        g.reseed(1717)
        const m = g.map
        const team = Array.from({ length: n }, (_, i) => g.add('test' + i))
        request(g, team[0], { type: 'start', level })
        for (const p of team) request(g, p, { type: 'ready', level })
        const s = g.state
        const plans = new Map()
        let target
        for (let step = 0; step < 30 * 2100 && g.map === m; step++) {
          const remaining = (keys) => keys.filter((k) => !s.done.includes(k))
          if (level === 10) {
            const lamps = remaining([4, 5])
            if (!lamps.length) target = 'X'
            else if (s.cells) target = lamps[0]
            else target = remaining([3, 1, 2]).find((k) => s.empty !== k) ?? remaining([1, 2, 3])[0]
          } else target = remaining([...s.opaque, 5])[0] ?? 'X'
          const o = m.items.find((o) => o.s === String(target)),
            goal = point(o.i, o.j)
          for (const p of team) {
            if (p.out || p.down) continue
            let plan = plans.get(p)
            if (!plan || plan.target !== target || step % 60 === 0) {
              plan = { target, line: path(m, p, goal) ?? [] }
              plans.set(p, plan)
            }
            while (plan.line.length && len(p, plan.line[0]) < 0.16) plan.line.shift()
            const arrived = len(p, goal) < 0.19
            const q = arrived ? o : (plan.line[0] ?? goal)
            request(g, p, {
              type: 'keys',
              level,
              fwd: arrived ? 0 : 1,
              side: 0,
              run: true,
              pitch: 0,
              yaw: Math.atan2(p.x - q.x, p.z - q.z),
            })
            if (arrived && near(m, p) === o && step % 9 === 0) request(g, p, { type: 'use', level })
          }
          g.tick(1 / 30)
        }
        assert.equal(g.map.episode, campaign.next(level))
        assert.ok(s.open)
        assert.ok(level === 10 ? s.done.includes(4) && s.done.includes(5) : s.done.includes(5))
        t.diagnostic(Math.round(g.elapsed) + ' 秒，死亡 ' + g.deaths + ' 次')
        recordPace(m.l.layer.number, n, g.elapsed)
      },
    )
