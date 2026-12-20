import { changes } from '../public/link.js'

// 同一房间每次只生成一份差分。慢客户端单独跳过旧帧，恢复时发送全量基线。
export class Frames {
  seq = 0
  send(clients, state) {
    const full = JSON.stringify(state)
    if (state.solo || ![...clients.values()].some((c) => c.compact)) {
      for (const c of clients.values()) if (c.readyState === 1 && c.bufferedAmount < 16384) c.send(full)
      this.base = null
      return
    }
    const current = JSON.parse(full)
    const seq = ++this.seq
    const refresh =
      !this.base || this.base.level !== state.level || this.base.phase !== state.phase || seq % 45 === 0
    const edits = refresh ? null : changes(this.base, current)
    this.base = current
    const patch = edits && JSON.stringify({ type: 'delta', seq, edits })
    const key = JSON.stringify({ ...current, seq })
    for (const c of clients.values()) {
      if (c.readyState !== 1) continue
      if (c.bufferedAmount > 8192) {
        c.needFull = true
        continue
      }
      c.send(!c.compact ? full : c.needFull || !patch || patch.length >= key.length ? key : patch)
      c.needFull = false
    }
  }
}

export function quota(count, seconds) {
  let balance = count,
    last = performance.now()
  return () => {
    const now = performance.now()
    balance = Math.min(count, balance + ((now - last) * count) / (seconds * 1000))
    last = now
    if (balance < 1) return false
    balance--
    return true
  }
}
export const cleanText = (text) =>
  typeof text === 'string'
    ? Array.from(text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').trim())
        .slice(0, 160)
        .join('')
    : ''
