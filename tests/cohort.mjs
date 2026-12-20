import { Game } from '../src/game.mjs'
import { Expedition } from './expedition.mjs'
import { fileURLToPath } from 'node:url'
import { rng } from '../public/districts.js'
import assert from 'node:assert/strict'

export function simulateTeam({
  seed = 1717,
  n = 2,
  level = 0,
  last = 9,
  fast = false,
  tapes = false,
  verbose = false,
} = {}) {
  const saved = Math.random
  Math.random = rng(seed)
  try {
    const result = {
      seed,
      players: n,
      style: fast ? 'fast' : 'normal',
      tapes,
      levels: [],
      caught: 0,
      warnings: 0,
      revives: 0,
    }
    const emit = (m) => {
      if (m.sfx === 'scare' || m.fall) result.caught++
      else if (m.sfx === 'alarm') result.warnings++
      if (m.type === 'line' && m.text?.includes('拉起了')) result.revives++
    }
    const g = new Game({ level, solo: n === 1, emit })
    for (let i = 0; i < n; i++) g.add('操作员' + i)
    const send = (p, type) => g.input(p, { type, level: g.idx })
    const team = new Expedition({
      fast,
      tapes,
      diagnose: verbose,
      checkpoint: (frame) => {
        if (verbose) console.log(frame.level, frame.s.stage, Math.round(frame.t), frame.deaths)
      },
    })
    send(g.players[0], 'start')
    for (let i = level; i <= last; i++) {
      assert.equal(g.idx, i)
      const started = g.elapsed,
        caught = g.deaths,
        beginRevive = result.revives
      for (const p of g.players) send(p, 'ready')
      const travel = g.players.map(() => 0)
      let hunt = 0,
        wait = 0
      while (g.idx === i && g.phase === 'play') {
        if (g.time > 7800 || g.time - team.stamp > 1700)
          throw Error(
            '计时上限 ' +
              JSON.stringify({
                i,
                elapsed: g.elapsed,
                s: g.state,
                agents: Array.from(team.agents.values(), (a) => [a.goal, a.step, a.route?.[a.step], a.arrived, a.act]),
                players: g.players.map((p) => [p.id, p.x, p.z, p.scan, p.down]),
                choice: team.choice,
              }),
          )
        const snap = g.snapshot()
        const commands = team.decide(snap)
        for (const [id, m] of commands)
          g.input(
            g.players.find((p) => p.id === id),
            m,
          )
        if (g.idx !== i || g.phase === 'end') break
        if (g.state.waiting) wait += 2
        if ([g, ...g.echoes].some((a) => a.enemy.mode === 'hunt')) hunt += 2
        g.tick(1 / 30)
        g.tick(1 / 30)
        for (const [k, p] of g.players.entries()) {
          const prev = snap.players[k],
            dist = Math.hypot(p.x - prev.x, p.z - prev.z)
          if (dist < 0.48) travel[k] += dist
        }
      }
      const stats = {
        floor: i + 1,
        level: g.idx === i ? g.map.l.layer.number : team.map.l.layer.number,
        seconds: Math.round(g.elapsed - started),
        meters: travel.map((d) => Math.round(d)),
        caught: g.deaths - caught,
        revives: result.revives - beginRevive,
        wait: Math.round(wait / 30),
        hunt: Math.round(hunt / 30),
      }
      result.levels.push(stats)
      if (verbose) console.log(JSON.stringify(stats))
    }
    if (last === 9) assert.equal(g.phase, 'end')
    if (tapes && level === 0 && last === 9) assert.equal(g.tapes, 1023)
    assert.equal(result.caught, g.deaths)
    return {
      ...result,
      hours: +(g.elapsed / 3600).toFixed(3),
      seconds: Math.round(g.elapsed),
      doors: team.doors,
      pulses: team.pulses,
      dodges: team.dodges,
    }
  } finally {
    Math.random = saved
  }
}
if (fileURLToPath(import.meta.url) === process.argv[1])
  console.log(
    JSON.stringify(
      simulateTeam({
        n: Number(process.argv[2] || 2),
        seed: Number(process.argv[3] || 1717),
        level: Number(process.argv[4] || 0),
        last: Number(process.argv[5] || 9),
        fast: process.argv.includes('--fast'),
        tapes: process.argv.includes('--tapes'),
        verbose: process.argv.includes('--verbose'),
      }),
    ),
  )
