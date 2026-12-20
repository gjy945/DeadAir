import { plugs } from './plug.mjs'
import { wire } from './film-operator.mjs'
import { weights } from './weights.mjs'
import { reel, approaching } from '../public/afterimage.js'
import { sequence } from '../public/story.js'
import { supplies, focusItem } from '../public/supplies.js'
// Test driver. Walk on the production collision grid and talk to Game only through its input protocol.
// A map reader knows the labelled targets. No coordinate writes, teleport commands, sleeping enemies or altered clocks.
import { choose } from './operator.mjs'
import { column, knockReady, rapCount } from '../public/night.js'
import assert from 'node:assert/strict'
import { Game } from '../src/game.mjs'
import { len, tile, path, clear, near, point } from '../public/levels.js'
import { phaseAt } from '../public/features.js'
import { rng, tones } from '../public/districts.js'
import { fileURLToPath } from 'node:url'

export function switches(bank) {
  for (let mask = 1; mask < 1 << bank.length; mask++) {
    const keys = []
    let a = bank.slice()
    for (let i = 0; i < a.length; i++)
      if ((mask >> i) & 1) {
        keys.push(i)
        a = a.map((v, j) => (Math.abs(i - j) <= 1 ? 1 - v : v))
      }
    if (a.every(Boolean)) return keys
  }
  throw Error('无解的配线矩阵')
}

export const orders = [
  [1],
  [1, 2, 3],
  [2, 1, 3],
  [1, 2, 3],
  [2, 4],
  [1, 2, 3],
  [1, 3, 2],
  [1, 2, 3],
  [1, 2],
  [3, 1, 2],
]
export function selectSite(z, f, here, map, nonce) {
  if (z.task.type === 'ring') return z.sites[sequence(nonce)[f.used.length]]
  return z.sites
    .filter((o) => !f.used.includes(o.site))
    .sort((a, b) => path(map, here, a).length - path(map, here, b).length)[0]
}
export function simulate({ seed = 1717, style = 'normal', tapes = false, verbose = false } = {}) {
  const saved = Math.random
  Math.random = rng(seed)
  try {
    const outcome = []
    const g = new Game({ solo: true }),
      p = g.add('夜班员')
    const decide = rng(seed + 73)
    const send = (type, data = {}) => g.input(p, { type, level: g.idx, ...data })
    const step = 1 / 30
    let distance = 0,
      hunt = 0,
      down = 0,
      walk = 0,
      run = 0,
      crouch = 0,
      idle = 0,
      errors = 0,
      retries = 0
    function frame() {
      const x = p.x,
        z = p.z,
        fall = !!p.down
      if (g.enemy.mode === 'hunt') hunt++
      g.tick(step)
      if (fall) down++
      else if (p.gait === 3) run++
      else if (p.gait === 2) walk++
      else if (p.gait === 1) crouch++
      else idle++
      const d = Math.hypot(p.x - x, p.z - z)
      if (d < 0.25) distance += d
    }
    const face = (o) => Math.atan2(p.x - o.x, p.z - o.z)
    function stay(seconds) {
      for (let i = 0; i < Math.round(seconds * 30); i++) {
        if (p.down) return false
        if (i % 7 === 0) send('keys', { yaw: p.yaw, low: p.low })
        frame()
      }
      return !p.down
    }
    function approach(o, quiet) {
      const route = path(g.map, p, o)
      if (!route)
        throw Error('UNREACHABLE ' + JSON.stringify([g.idx, g.state.stage, o.s, p.x, p.z, g.map.getStage()]))
      if (!g.map.wall(tile(p.x), tile(p.z))) route.unshift(point(tile(p.x), tile(p.z)))
      let previous = null
      for (const target of route) {
        let guard = 215
        const obstruction = g.map.features.cellAt(target.x, target.z)
        if (obstruction?.kind === 'ward' && !g.state.doors.includes(obstruction.number)) {
          const gate = obstruction
          while (len(p, gate) > 2.12 && --guard > 0) {
            send('keys', { yaw: face(gate), fwd: 1 })
            frame()
            if (p.down) return false
          }
          send('keys', { yaw: face(gate) })
          if (!stay(0.28)) return false
          send('use')
          if (!stay(0.4)) return false
        }
        if (obstruction?.kind === 'arc' && phaseAt(obstruction, g.time) !== 'off') {
          if (!stay(2.85)) return false
        }
        const heading = face(target)
        if (
          previous !== null &&
          Math.cos(heading - previous) < 0.5 &&
          style === 'normal' &&
          g.enemy.mode !== 'hunt'
        ) {
          // Reading a junction and turning the camera. No artificial time holds in the level rules.
          send('keys', { yaw: heading })
          if (!stay(0.18 + 0.35 * decide())) return false
        }
        previous = heading
        while (len(p, target) > 0.104 && --guard > 0) {
          const yaw = face(target),
            e = g.enemy,
            d = len(e, p)
          const watching =
            e.active && (g.idx === 6 || (g.idx === 1 && e.intent !== 'gallop')) && d < 16 && clear(g.map, p, e)
          const sprint =
            style === 'fast' ||
            (style !== 'walk' &&
              ((e.mode === 'hunt' && !watching && d < 24) ||
                !!g.state.deadline ||
                (g.state.open && g.idx === 9)))
          const sneak = style === 'normal' && !sprint && d < 8 && e.active && g.map.l.enemy === 'ear'
          const pulse = style === 'normal' && d < 6.5 && e.mode === 'hunt' && !p.capacitor && clear(g.map, p, e)
          const aim = watching || pulse ? face(e) : yaw
          send('keys', {
            yaw: aim,
            fwd: Math.cos(yaw - aim),
            side: -Math.sin(yaw - aim),
            low: sneak || obstruction?.kind === 'pipes',
            run: sprint && p.strain < 0.75,
          })
          if (pulse) send('pulse')
          frame()
          if (p.down) return false
        }
        assert.ok(guard > 0, '卡住 ' + JSON.stringify([g.idx, g.state.stage, p.x, p.z, target, o.s]))
      }
      send('keys', { yaw: face(o), low: quiet })
      frame()
      if (p.down || !stay(style === 'normal' ? 1.1 + decide() * 1.7 : 0.23)) return false
      assert.equal(near(g.map, p)?.id, o.id, '无法操作 ' + o.s)
      const type = o.kind === 'field' && g.map.zones[o.sector].task.type
      if (type === 'negative') {
        for (let i = 0; i < 58; i++) {
          send('keys', { yaw: face(o), focus: true })
          frame()
          if (p.down) return false
        }
      }
      if (type === 'tide' && !g.state.field.latched)
        while (column(g.time, o.site) > 0.24) if (!stay(0.12)) return false
      if (type === 'bleach' && !g.state.field.developed) {
        if (!p.bag.includes('lamp')) {
          const lamp = supplies(g.map).find((a) => a.zone === o.sector && a.kind === 'lamp')
          send('keys', { yaw: face(lamp), pitch: -0.8 })
          send('pick', { pick: lamp.id })
          send('keys', { yaw: face(o) })
        }
        if (!p.light) send('light')
        send('use')
        if (!stay(0.47)) return false
        send('light')
      }
      if (type === 'knock') {
        send('use')
        const taps = rapCount(g.state.nonce, o.site)
        if (!stay(knockReady + 0.25)) return false
        for (let i = 1; i < taps; i++) {
          send('use')
          if (!stay(0.36)) return false
        }
      }
      send('use')
      if (type === 'ring' && g.state.field.plugs) {
        const arr = plugs(g.state.nonce)
        for (const value of [...arr.slice(g.state.field.plugs.length), 5]) {
          if (!stay(style === 'normal' ? 1.7 : 0.35)) return false
          send('solve', { id: o.id, value })
        }
      }
      if (type === 'bleach') {
        if (!stay(style === 'normal' ? 7.3 : 0.4)) return false
        send('solve', { id: o.id, value: wire(g.state.nonce) })
      }
      if (type === 'tide') {
        if (!stay(style === 'normal' ? 6.3 : 0.4)) return false
        send('solve', { id: o.id, value: weights(g.state.nonce) })
      }
      if (type === 'negative') {
        if (!stay(style === 'normal' ? 5.5 : 0.4)) return false
        send('solve', { id: o.id, value: reel(g.state.nonce).findIndex(approaching) })
      }
      if (type === 'knock') return stay(1.1)
      return true
    }
    function solve(o, value) {
      if (stay(style === 'normal' ? (typeof value === 'string' ? value.length * 0.72 + 2.75 : 0.78) : 0.27))
        send('solve', { id: o.id, value })
    }
    send('start')
    for (let i = 0; i < 10; i++) {
      assert.equal(g.idx, i)
      send('ready')
      let attempts = 0,
        last = g.elapsed,
        meters = distance,
        caught = g.deaths,
        zone = -2
      const stamp = () => ({
        floor: i + 1,
        seconds: Math.round(g.elapsed - last),
        meters: Math.round(distance - meters),
        caught: g.deaths - caught,
      })
      while (g.idx === i && g.phase === 'play') {
        while (p.down) frame()
        if (++attempts > 220 || g.elapsed - last > 7800)
          throw Error('过多重试 ' + JSON.stringify([stamp(), g.state, p.x, p.z]))
        const s = g.state,
          m = g.map
        if (zone !== s.stage) {
          zone = s.stage
          if (style === 'normal' && !stay(3 + decide() * 3)) continue
        }
        let o,
          z = m.zones[s.stage],
          f = s.field
        if (s.open) o = p.backstage && m.hatch ? m.hatch : m.exit
        else if (z) o = selectSite(z, f, p, m, s.nonce)
        else if (tapes && !(g.tapes & (1 << i))) o = m.items.find((o) => o.s === 'D')
        else {
          const n = orders[i].find((k) => !s.done.includes(k))
          o = n ? m.items.find((o) => o.n === n) : m.hub
        }
        if (!o) throw Error('没有可操作目标 ' + JSON.stringify([i, s]))
        if (!approach(o, false)) {
          retries++
          continue
        }
        if (s.open || i !== g.idx || g.phase === 'end' || s.stage !== zone || o.kind === 'tape') continue
        if (z?.task.family) {
          let guard = 0
          while (!p.down && s.stage === zone && !f.used.includes(o.site) && ++guard < 350) {
            if (!stay(0.205)) break
            const work = f.work?.[o.site],
              key = choose(z.task, work, g.time)
            if (!work) send('use')
            else if (key) send('solve', { id: o.id, value: key })
          }
          assert.ok(guard < 350, '操作卡住 ' + JSON.stringify([i, s.stage, o.site, f]))
          continue
        }
        if (!z) {
          if (i === 1 && o.n === 3) for (const k of switches(s.power)) solve(o, k)
          if (i === 3 && o === m.hub) solve(o, [3, 1, 2].map((n) => s.clues[n].at(-1)).join(''))
          if (i === 5 && o.n === 3)
            solve(o, [...(s.clues[1].slice(-2) + s.clues[2].slice(-2))].reverse().join(''))
          if (i === 7)
            while (!s.done.includes(o.n) && !p.down && s.stage < 0) {
              if (stay(0.36)) send('use')
            }
          if (i === 8 && o.n === 2)
            solve(
              o,
              s.clues[1]
                .split('  ·  ')
                .map((c) => tones.indexOf(c) + 1)
                .join(''),
            )
        }
        if (s.warning > 0) errors++
      }
      outcome.push(stamp())
      if (verbose) console.log(stamp())
    }
    assert.equal(g.phase, 'end')
    if (tapes) assert.equal(g.tapes, 1023)
    return {
      seed,
      style,
      tapes,
      levels: outcome,
      seconds: Math.round(g.elapsed),
      hours: +(g.elapsed / 3600).toFixed(3),
      meters: Math.round(distance),
      caught: g.deaths,
      walk: Math.round(walk / 30),
      run: Math.round(run / 30),
      crouch: Math.round(crouch / 30),
      down: Math.round(down / 30),
      readAndTurn: Math.round(idle / 30),
      hunt: Math.round(hunt / 30),
      retries,
      errors,
    }
  } finally {
    Math.random = saved
  }
}
if (fileURLToPath(import.meta.url) === process.argv[1])
  console.log(
    JSON.stringify(
      simulate({
        seed: +process.argv[2] || 1717,
        style: process.argv[3] || 'normal',
        tapes: process.argv.includes('--tapes'),
        verbose: process.argv.includes('--verbose'),
      }),
    ),
  )
