import { dockName, fileSlot, liveWire, glare, shattering } from '../public/office.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recordPace } from './route-pace.mjs'
import { rng } from '../public/districts.js'
import { point, path, len, near, campaign } from '../public/levels.js'
import {
  crossingAt,
  freightReady,
  railPoint,
  stopMetres,
  finishLine,
  dispatchCode,
  runaway,
} from '../public/freight.js'
import { focusAction } from '../public/interaction.js'
import { Game } from '../src/game.mjs'
import { request } from '../src/actions.mjs'
for (const level of [10, 11])
  for (let n = 1; n <= 4; n++)
    test(
      (level === 10 ? '仓库' : '办公室') + ' ' + n + ' 人熟路冲刺，保留现场事件、敌人、死亡和撤离判定',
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
        if (level === 10) {
          const focus = focusAction(m, team[0], s)
          request(g, team[0], { type: 'pick', level, target: focus.target, pick: focus.item.id })
          assert.equal(team[0].bag[0], 'lamp')
        }
        const code = dispatchCode(s.nonce)
        const tasks = [
          [code.weight],
          [1, 0],
          code.taps,
          [1, 0],
          [code.track],
          [1],
          [code.phase, (code.phase + 1) % 3, (code.phase + 2) % 3],
          [1, 2],
        ]
        let lastStation = -1
        let chaseCount = 0,
          chased = false,
          chaseTime = 0
        let target
        for (let step = 0; step < 30 * 2100 && g.map === m; step++) {
          const remaining = (keys) => keys.filter((k) => !s.done.includes(k))
          if (level === 10) {
            const lamps = remaining([4, 5])
            if (freightReady(s)) {
              const f = s.freight
              if (f.stop !== lastStation) {
                lastStation = f.stop
                t.diagnostic('货运站 ' + f.stop + '　' + Math.round(g.time) + 's，死亡 ' + g.deaths)
              }
              if (f.distance >= finishLine) target = 'X'
              else if (f.distance >= stopMetres[f.stop])
                target = 'freight' + f.stop + '-' + tasks[f.stop][f.step]
              else target = 'rail'
            } else if (s.cells) target = lamps[0]
            else target = remaining([3, 1, 2]).find((k) => s.empty !== k) ?? remaining([1, 2, 3])[0]
          } else {
            const f = s.film
            if (f.site !== lastStation) {
              lastStation = f.site
              t.diagnostic('办公室 ' + f.site + '　' + Math.round(g.elapsed) + 's，死亡 ' + g.deaths)
            }
            const slot = [0, fileSlot(s.nonce), f.step, [1, 0, 2][f.step], liveWire(s.nonce), 0, 0, 0][f.site]
            target = s.open
              ? 'X'
              : f.site < 0
                ? remaining([...s.opaque, 5])[0]
                : !f.holder
                  ? m.items[s.anchor].s
                  : dockName(f.site, slot)
          }
          const f = s.freight
          const rail = target === 'rail'
          const zone = rail ? crossingAt(f) : null
          const offset = zone?.leg === 6 ? -2.3 : zone?.leg === 3 ? 0.8 : runaway(f?.stop) ? 24 : 3.4
          const ahead = rail ? Math.min(stopMetres[f.stop], f.distance + offset) : 0
          const o = rail ? railPoint(ahead) : m.items.find((o) => o.s === String(target))
          const goal = rail ? o : point(o.i, o.j)
          const lens = o.task === 'screen'
          for (const p of team) {
            if (p.out || p.down) continue
            let plan = plans.get(p)
            if (!plan || plan.target !== target || step % (rail ? 9 : 60) === 0) {
              plan = { target, line: path(m, p, goal) ?? [] }
              plans.set(p, plan)
            }
            while (plan.line.length && len(p, plan.line[0]) < 0.16) plan.line.shift()
            const mark = lens ? { x: goal.x - 0.56, z: goal.z } : goal
            const arrived = len(p, mark) < 0.19
            const q = arrived ? o : (plan.line[0] ?? mark)
            if (
              level === 10 &&
              p.bag[0] === 'lamp' &&
              !!p.light !== (rail && (s.blackout > 0 || zone?.leg === 3))
            )
              request(g, p, { type: 'light', level })
            request(g, p, {
              type: 'keys',
              level,
              fwd: arrived ? 0 : 1,
              side: 0,
              run: zone?.leg !== 2,
              low:
                zone?.leg === 1 ||
                (level === 11 &&
                  ((s.film.site === 3 && !s.film.shade && glare(p)) ||
                    ((lens || o.task === 'load') && len(p, goal) < 2))),
              pitch: 0,
              yaw: Math.atan2(p.x - q.x, p.z - q.z),
            })
            if (
              level === 11 &&
              o.kind === 'film' &&
              ((s.film.holder && p.id !== s.film.holder) ||
                (o.task === 'reel' && s.film.step && !shattering(g.time, s.film.stamp)))
            )
              continue
            if (!rail && arrived && near(m, p) === o && step % 9 === 0) request(g, p, { type: 'use', level })
          }
          if (level === 11) {
            const visibleChase = [g, ...g.echoes].some(
              (a) =>
                a.enemy.active &&
                a.enemy.mode === 'hunt' &&
                team.some((p) => !p.out && !p.down && len(a.enemy, p) < 18),
            )
            if (visibleChase && !chased) chaseCount++
            chased = visibleChase
            if (chased) chaseTime += 1 / 30
          }
          g.tick(1 / 30)
        }
        if (level === 11) assert.ok(chaseCount > 0, '沿途没有追兵接近')
        if (level === 11) t.diagnostic('近距追逐 ' + chaseCount + ' 段，共 ' + Math.round(chaseTime) + ' 秒')
        assert.equal(
          g.map.episode,
          campaign.next(level),
          JSON.stringify([target, s.film, s.freight, s.done, g.deaths, team.map((p) => [p.x, p.z, p.out])]),
        )
        assert.ok(g.elapsed >= 1200 && g.elapsed <= 1800, String(g.elapsed))
        assert.ok(s.open)
        assert.ok(level === 10 ? s.done.includes(4) && s.done.includes(5) : s.done.includes(5))
        t.diagnostic(Math.round(g.elapsed) + ' 秒，死亡 ' + g.deaths + ' 次')
        recordPace(m.l.layer.number, n, g.elapsed)
      },
    )
