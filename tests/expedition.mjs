import { plugs } from './plug.mjs'
import { wire } from './film-operator.mjs'
import { weights } from './weights.mjs'
import { reel, approaching } from '../public/afterimage.js'
import { sequence } from '../public/story.js'
import { supplies, focusItem } from '../public/supplies.js'
// 与网络客户端共用的操作器。只消费公开快照与平面图，用 keys、use、pulse、solve 做决策。
// 不改坐标、寻路结果、敌人计时器、机关状态或关卡数据。
import { column, rapCount } from '../public/night.js'
import { path, len, tile, near, point, clear, layout, walkable } from '../public/levels.js'
import { carAt, lanePosition, phaseAt } from '../public/features.js'
import { tones } from '../public/districts.js'
import { choose } from './operator.mjs'
import { orders, switches, selectSite } from './journey.mjs'

export function avoid(map, p, s, t, goal) {
  if (!s.car) return null
  const lane = map.features.lanes[s.car.id],
    car = carAt(lane, s.car, t)
  const { d, offset } = lanePosition(lane, p)
  const front = lanePosition(lane, goal)
  if (d < car.d - 2.7 || d > lane.length + 2.5 || d < 0 || (offset > 3.5 && front.offset > 1.6)) return null
  if (offset >= 1.42 && front.offset > 1.38) return null
  if (offset >= 1.42) return { x: p.x, z: p.z, wait: true }
  const signed = (p.z - lane.z) * lane.dx - (p.x - lane.x) * lane.dz
  const same = signed > 0 ? 1 : -1
  for (const side of [same, -same]) {
    const test = { x: p.x - lane.dz * (side * 1.79 - signed), z: p.z + lane.dx * (side * 1.79 - signed) }
    if (walkable(map, test.x, test.z) && clear(map, test, p)) return test
  }
  return null
}
export function terminal(map, s, o) {
  const i = map.idx
  if (s.stage < 0) {
    if (i === 1 && o.n === 3) return switches(s.power)[0]
    if (i === 3 && o === map.hub) return [3, 1, 2].map((n) => s.clues[n].at(-1)).join('')
    if (i === 5 && o.n === 3) return [...(s.clues[1].slice(-2) + s.clues[2].slice(-2))].reverse().join('')
    if (i === 8 && o.n === 2)
      return s.clues[1]
        .split('  ·  ')
        .map((c) => tones.indexOf(c) + 1)
        .join('')
  }
}
const unmask = (p, k) => !((p.scan >> k) & 1)
export class Expedition {
  constructor({ fast = false, tapes = false, diagnose = false, checkpoint = () => {} } = {}) {
    this.agents = new Map()
    this.fast = fast
    this.tapes = tapes
    this.diagnose = diagnose
    this.checkpoint = checkpoint
    this.stage = -2
    this.attempts = 0
    this.doors = 0
    this.mends = 0
    this.pulses = 0
    this.dodges = 0
  }
  decide(frame) {
    const { level: i, players, s, t } = frame
    if (this.map?.idx !== i) {
      this.map = layout(i)
      this.agents.clear()
      this.phase = ''
      this.stage = -2
    }
    const map = this.map,
      messages = []
    map.setStage(s.stage)
    map.features.setDoors(s.doors)
    map.garage?.setFleet(s.fleet)
    const send = (p, type, rest = {}) => messages.push([p.id, { type, level: i, ...rest }])
    if (this.stage !== s.stage) {
      this.stage = s.stage
      this.phase = ''
      this.stamp = t
      this.checkpoint(frame)
    }
    const z = map.zones[s.stage],
      f = s.field
    const active = players.filter((p) => !p.out && p.ready)
    if (!active.length) return messages
    const who = active.find((p) => !p.down) || active[0]
    const key = [s.stage, s.open, s.waiting, f.used.join('.'), s.done.join('.'), frame.tapes].join('/')
    if (this.phase !== key) {
      this.phase = key
      if (s.open) this.choice = map.exit
      else if (z) this.choice = s.waiting ? z.sites[f.used.at(-1)] : selectSite(z, f, who, map, s.nonce)
      else if (this.tapes && !(frame.tapes & (1 << i))) this.choice = map.items.find((q) => q.s === 'D')
      else {
        const n = orders[i].find((k) => !s.done.includes(k))
        this.choice = n ? map.items.find((o) => o.n === n) : map.hub
      }
    }
    const present = [frame.enemy, ...(frame.echoes || [])].filter((e) => e.active)
    let issued = false
    const opened = new Set()
    for (const p of active) {
      if (p.down) {
        this.agents.delete(p.id)
        continue
      }
      const a = this.agents.get(p.id) || { act: 0, stall: 0, turn: 0, last: 0, lastMotion: t, step: 0 }
      this.agents.set(p.id, a)
      const face = (o) => Math.atan2(p.x - o.x, p.z - o.z)
      const still = (yaw = p.yaw, low = false) => send(p, 'keys', { yaw, low })
      const forward = (q, { run = false, low = false, aim = face(q) } = {}) => {
        const yaw = face(q)
        send(p, 'keys', { yaw: aim, fwd: Math.cos(yaw - aim), side: -Math.sin(yaw - aim), low, run })
      }
      const save = players.find((q) => q.down && len(p, q) < 2.2 && clear(map, p, q))
      if (save && t >= a.act) {
        still(face(save))
        send(p, 'use', { rescue: save.id })
        this.mends++
        a.act = t + 0.28
        continue
      }
      let o = s.open && map.hatch && p.backstage ? map.hatch : this.choice
      if (z && !p.visitor && !frame.solo) {
        const missing = f.used.find((k) => unmask(p, k))
        if (missing != null) o = z.sites[missing]
        else if (s.waiting) {
          const e = present.find((e) => e.focus === p.id)
          still(e ? face(e) : p.yaw, true)
          continue
        }
      }
      if (!o) throw Error('目标丢失 ' + key)
      if (t - a.lastMotion > 8 && a.goal === o.id && a.remaining > 0 && !a.braking) {
        if (this.diagnose) console.log('repath', i, s.stage, p.id, p.x, p.z, a.route[a.step])
        a.goal = null
        a.stall++
      }
      if (a.stall > 14)
        throw Error(
          '卡住 ' +
            JSON.stringify([
              i,
              s.stage,
              p.id,
              p.x,
              p.z,
              { hidden: p.hidden, down: p.down, low: p.low, stamina: p.stamina },
              o,
              a.route[a.step],
            ]),
        )
      if (o.id !== a.goal || !a.route || a.level !== i) {
        const route = path(map, p, o)
        if (!route) throw Error('路断 ' + JSON.stringify([i, s.stage, p, o]))
        a.route = map.wall(tile(p.x), tile(p.z)) ? route : [point(tile(p.x), tile(p.z)), ...route]
        a.step = 0
        a.goal = o.id
        a.level = i
        a.low = false
        a.lastMotion = t
        a.arrived = null
        a.panel = false
        a.heading = null
        a.turn = t + (t - this.stamp < 0.16 && !this.fast ? 3.2 + 0.13 * p.id : 0)
      }
      let dest = a.route[a.step]
      if (dest && len(p, dest) > 6.8) {
        a.goal = null
        continue
      }
      const tolerance = 0.194
      while (dest && len(p, dest) < tolerance) {
        a.step++
        a.lastMotion = t
        a.stall = 0
        a.braking = false
        dest = a.route[a.step]
        if (!dest) break
        const direction = face(dest)
        if (!this.fast && a.heading != null && Math.cos(a.heading - direction) < 0.46 && !s.deadline)
          a.turn = t + 0.28 + 0.033 * (p.id % 3)
        a.heading = direction
      }
      a.remaining = a.route.length - a.step
      let enemy = null,
        d = 1e4
      for (const q of present) {
        const distance = len(p, q)
        if (distance < d && (q.focus === p.id || distance < 5)) {
          enemy = q
          d = distance
        }
      }
      const watch =
        enemy && (i === 6 || (i === 1 && enemy.intent !== 'gallop')) && d < 17 && clear(map, p, enemy)
      const blink = enemy && d < 6.9 && !p.capacitor && enemy.mode === 'hunt' && clear(map, p, enemy)
      if (blink && !watch && !issued) {
        still(face(enemy))
        send(p, 'pulse')
        this.pulses++
        issued = true
        continue
      }
      if (!dest) {
        const quiet = false
        if (z?.task.type === 'negative') send(p, 'keys', { yaw: face(o), focus: true })
        else still(face(o), quiet)
        if (a.arrived == null) a.arrived = t
        if (len(p, o) > 2.14 || near(map, { ...p, yaw: face(o) })?.id !== o.id) {
          a.goal = null
          continue
        }
        if (a.act > t || t - a.arrived < (this.fast ? 0.32 : 1.58) || (issued && !s.open)) continue
        if ((o !== this.choice && !s.open) || s.waiting) continue
        // 由第一位到场的操作者接线。其他人只校验读数，避免同时切换两次同一开关。
        if (!s.open) {
          const first = active.find(
            (q) => !q.down && this.agents.get(q.id)?.goal === o.id && this.agents.get(q.id)?.arrived != null,
          )
          if (first && first !== p) continue
        }
        if (z?.task.family) {
          const work = f.work?.[o.site]
          const key = choose(z.task, work, t)
          if (!work) send(p, 'use')
          else if (key) send(p, 'solve', { id: o.id, value: key })
          a.act = t + (key || !work ? (this.fast ? 0.212 : 0.28) : 0.05)
          issued = true
          continue
        }
        const role = z?.task.type
        if (role === 'ring' && f.plugs) {
          send(p, 'solve', { id: o.id, value: plugs(s.nonce)[f.plugs.length] ?? 5 })
          a.act = t + (this.fast ? 0.24 : 1.7)
          issued = true
          continue
        }
        if (role === 'negative' && f.exposed) {
          send(p, 'solve', { id: o.id, value: reel(s.nonce).findIndex(approaching) })
          a.act = t + 0.45
          issued = true
          continue
        }
        if (role === 'negative' && (!p.action || t - p.action.at < 1.75)) continue
        if (role === 'tide' && s.field.latched) {
          send(p, 'solve', { id: o.id, value: weights(s.nonce) })
          a.act = t + 0.45
          issued = true
          continue
        }
        if (role === 'tide' && column(t, o.site) > 0.23) continue
        if (role === 'bleach' && f.developed) {
          send(p, 'solve', { id: o.id, value: wire(s.nonce) })
          a.act = t + 0.5
          issued = true
          continue
        }
        if (role === 'bleach' && !p.bag.includes('lamp')) {
          const lamp = supplies(map).find((a) => a.zone === o.sector && a.kind === 'lamp')
          send(p, 'keys', { yaw: face(lamp), pitch: -0.8 })
          send(p, 'pick', { pick: lamp.id })
          continue
        }
        if (role === 'bleach' && p.light === (p.action?.id === o.id)) {
          send(p, 'light')
          a.act = t + 0.22
          continue
        }
        if (role === 'knock' && (p.action?.ready > t || p.action?.n >= rapCount(s.nonce, o.site))) continue
        const value = terminal(map, s, o)
        if (value !== undefined && a.panel) {
          send(p, 'solve', { id: o.id, value })
          a.act = t + (this.fast ? 0.21 : 0.58)
        } else {
          send(p, 'use')
          a.act = t + (value !== undefined && !this.fast ? (typeof value === 'string' ? 4.14 : 0.88) : 0.351)
          a.panel = true
        }
        if (!s.open) issued = true
        this.attempts++
        continue
      }
      const gate = map.features.cellAt(dest.x, dest.z)
      if (gate?.kind === 'ward' && !s.doors.includes(gate.number) && len(p, gate) < 2.02) {
        still(face(gate))
        if (!opened.has(gate.id) && t >= a.act) {
          send(p, 'use')
          a.act = t + 0.46
          this.doors++
          opened.add(gate.id)
        }
        continue
      }
      if (gate?.kind === 'arc' && len(p, gate) > 1.2 && phaseAt(gate, t) !== 'off') {
        still(face(gate))
        continue
      }
      const evasive = i === 3 ? avoid(map, p, s, t, dest) : null
      if (evasive && !a.braking && s.car && a.evaded !== s.car.at) {
        a.evaded = s.car.at
        this.dodges++
      }
      a.braking = !!evasive
      if (evasive?.wait) {
        still()
        a.lastMotion = t
        continue
      }
      if (evasive) {
        forward(evasive, { run: true })
        a.lastMotion = t
        continue
      }
      if (t < a.turn && (!enemy || enemy.mode !== 'hunt')) {
        still(face(dest))
        continue
      }
      const run =
        this.fast || s.deadline > t || (s.open && i === 9) || (enemy?.mode === 'hunt' && !watch && d < 24)
      const sneak = gate?.kind === 'pipes' || (!run && d < 8 && map.l.enemy === 'ear')
      forward(dest, { low: sneak, run: run && !(p.strain > 0.72), aim: watch ? face(enemy) : face(dest) })
    }
    return messages
  }
}
