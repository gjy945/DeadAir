import { period } from './island.js'
import { follow } from './prediction.js'

// 差分只比较 JSON 传输后的值。单元素表示替换，空数组表示删除，其余是键和子差分交替排列。
export function changes(old, next) {
  if (old === next) return
  if (
    !old ||
    !next ||
    typeof old !== 'object' ||
    typeof next !== 'object' ||
    Array.isArray(old) !== Array.isArray(next) ||
    (Array.isArray(old) && old.length !== next.length) ||
    (next.id !== undefined && old.id !== next.id)
  )
    return [next]
  const edits = []
  for (const key of Object.keys(next)) {
    const value = changes(old[key], next[key])
    if (value) edits.push(Array.isArray(next) ? +key : key, value)
  }
  for (const key of Object.keys(old)) if (!Object.hasOwn(next, key)) edits.push(key, [])
  return edits.length ? edits : undefined
}
export function applyChanges(old, edits) {
  if (!Array.isArray(edits) || !edits.length) throw Error('状态差分无效')
  if (edits.length === 1) return edits[0]
  const value = Array.isArray(old) ? old.slice() : { ...old }
  for (let j = 0; j < edits.length; j += 2) {
    const key = edits[j],
      change = edits[j + 1]
    if (
      !['string', 'number'].includes(typeof key) ||
      key === '__proto__' ||
      key === 'prototype' ||
      key === 'constructor'
    )
      throw Error('状态字段无效')
    if (!change.length) delete value[key]
    else value[key] = applyChanges(old[key], change)
  }
  return value
}

// Only interpolate poses. Combat, ownership, interaction and visibility
// flags always come from the latest authoritative packet.
const moving = {
  town: ['actors'],
  city: ['dog'],
  desert: ['spirits'],
  summit: ['dog'],
  court: ['shades'],
  island: ['shades'],
  deep: ['beast', 'tiny'],
  karst: ['moths'],
  garden: ['hound'],
  sewer: ['hound', 'eyes', 'rats'],
}
function pose(q, a, b, k) {
  if (!q || !a || !b || !Number.isFinite(q.x) || !Number.isFinite(q.z)) return q
  for (const p of [a, b]) {
    if (
      p.id !== q.id ||
      p.f !== q.f ||
      p.active !== q.active ||
      p.live !== q.live ||
      !!p.quiet !== !!q.quiet ||
      !(Math.hypot(q.x - p.x, q.z - p.z, (q.baseY ?? 0) - (p.baseY ?? 0)) < 2.6)
    )
      return q
  }
  const v = { ...q }
  for (const axis of ['x', 'z', 'baseY', 'pitch', 'yaw']) {
    if (![a[axis], b[axis], q[axis]].every(Number.isFinite)) continue
    const d = b[axis] - a[axis]
    v[axis] = a[axis] + k * (axis === 'yaw' ? Math.atan2(Math.sin(d), Math.cos(d)) : d)
  }
  return v
}
function creatures(s, a, b, k) {
  if (!s || !a || !b) return s
  const key = Object.keys(moving).find((key) => s[key] && a[key] && b[key])
  if (!key) return s
  const frame = { ...s[key] }
  for (const field of moving[key]) {
    const q = frame[field],
      left = a[key][field],
      right = b[key][field]
    if (!q || !left || !right) continue
    if (!Array.isArray(q)) frame[field] = pose(q, left, right, k)
    else if (q.length === left.length && q.length === right.length)
      frame[field] = q.map((v, j) => pose(v, left[j], right[j], k))
  }
  return { ...s, [key]: frame }
}
const clocks = [
  'desert',
  'summit',
  'aerie',
  'court',
  'coast',
  'island',
  'deep',
  'karst',
  'garden',
  'springs',
  'sewer',
]
// Keep the local chapter epoch on checkpoint restore. Never advance a paused
// simulation or a deliberately capped clock (e.g. the airport timetable).
export function sceneFrame(state, t) {
  const { s } = state,
    delta = t - state.t
  if (!s || !Number.isFinite(delta) || !delta || state.paused || Math.abs(delta) > 0.35) return state
  const dt = Math.max(-0.08, Math.min(0.1, delta))
  if (s.city)
    return { ...state, s: { ...s, city: { ...s.city, clock: s.city.clock + dt * (1 - s.city.brake) } } }
  const key = clocks.find((key) => Number.isFinite(s[key]?.time))
  if (!key) return state
  const q = { ...s[key], time: Math.max(0, s[key].time + dt) }
  if (key === 'island' && !q.gripped && !q.ruined) q.angle += (dt * 2 * Math.PI) / period
  return { ...state, s: { ...s, [key]: q } }
}

export class RemoteMotion {
  frames = []
  jitter = 0
  push(state, now) {
    const last = this.frames.at(-1)
    if (
      !last ||
      state.level !== last.state.level ||
      last.state.phase !== state.phase ||
      last.state.paused !== state.paused ||
      state.t < last.state.t ||
      now - last.now > 500 ||
      state.phase !== 'play'
    ) {
      this.frames = []
      this.lastDraw = now
      this.cursor = state.t
      this.jitter = 0
    } else if (state.t === last.state.t) {
      this.frames.pop()
    } else {
      const variation = Math.abs(now - last.now - (state.t - last.state.t) * 1000)
      this.jitter += 0.14 * (Math.min(140, variation) - this.jitter)
    }
    this.frames.push({ state, now })
    if (this.frames.length > 8) this.frames.shift()
  }
  sample(state, id, now) {
    const end = this.frames.at(-1)
    if (!end || state.paused || state.phase !== 'play' || this.frames.length < 2) return state
    const buffer = 72 + Math.min(80, this.jitter * 1.8)
    const desired = Math.min(state.t, state.t + (now - end.now - buffer) / 1000)
    const elapsed = Math.max(0, (now - (this.lastDraw ?? now)) / 1000)
    this.lastDraw = now
    const advance = elapsed * Math.max(0.8, Math.min(1.2, 1 + (desired - this.cursor - elapsed) * 5))
    this.cursor = Math.min(state.t, Math.max(this.frames[0].state.t, this.cursor + advance))
    const i = Math.max(
      1,
      this.frames.findIndex((f) => f.state.t >= this.cursor),
    )
    const a = this.frames[i - 1].state,
      b = this.frames[i].state
    const k = (this.cursor - a.t) / Math.max(0.00001, b.t - a.t)
    const players = state.solo
      ? state.players
      : state.players.map((q) => {
          if (q.id === id || q.transit || !q.ready || q.down || q.out || q.hidden != null) return q
          const left = a.players.find((p) => p.id === q.id),
            right = b.players.find((p) => p.id === q.id)
          if (
            !left ||
            !right ||
            [left, right].some(
              (p) => p.relocated !== q.relocated || p.hidden !== q.hidden || p.down || p.out || !p.ready,
            )
          )
            return q
          const v = follow(left, right, (k * 1000) / 15)
          return {
            ...q,
            interpolated: true,
            x: v.x,
            z: v.z,
            yaw: v.yaw,
            pitch: v.pitch,
            lift: v.lift,
            baseY: v.baseY,
            lean: v.lean,
          }
        })
    const s = b.t - a.t > 0.18 || state.t - a.t > 0.25 ? state.s : creatures(state.s, a.s, b.s, k)
    return { ...state, players, s }
  }
}
