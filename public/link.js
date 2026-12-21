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

// 只缓冲其他队员的显示坐标。自己的输入预测、受伤和物品交互始终使用最新状态。
export class RemoteMotion {
  frames = []
  jitter = 0
  push(state, now) {
    const last = this.frames.at(-1)
    if (
      !last ||
      state.level !== last.state.level ||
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
    if (!end || state.solo || this.frames.length < 2) return state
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
    const players = state.players.map((q) => {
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
    return { ...state, players }
  }
}
