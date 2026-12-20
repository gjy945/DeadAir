import { len, walkable, clear } from '../public/levels.js'
import { rng } from '../public/districts.js'

export function resetTraces(g) {
  g.traceDie = rng(g.state.nonce ^ 0x95d1b3)
  g.traces = new Map()
  g.nextTrace = 11 + g.traceDie() * 6
  g.traceFrame = 0
}

// 只把选中的脚步串放进快照。换层、掉线、瞬移、躲藏都会丢弃旧足迹。
export function traces(g) {
  const { time: t, state: s, map } = g
  const dt = Math.max(0, Math.min(0.15, t - g.traceFrame))
  g.traceFrame = t
  if (s.after && t >= s.after.end) delete s.after
  const eligible = []
  const live = g.players.filter((p) => p.ready && !p.down && !p.out && p.hidden == null)
  for (const id of g.traces.keys()) if (!live.some((p) => p.id === id)) g.traces.delete(id)
  for (const p of live) {
    let track = g.traces.get(p.id)
    if (!track || len(track, p) > 2.4 || track.stage !== s.stage) {
      track = { stage: s.stage, x: p.x, z: p.z, walk: [], history: [], last: t }
      g.traces.set(p.id, track)
    }
    track.history.push({ at: t, gait: p.gait })
    while (track.history.length > 1 && track.history[1].at <= t - 0.56) track.history.shift()
    const q = s.incident
    if (q && p.id === q.subject && q.end > t) {
      const delayed = track.history[0].gait || 0
      if (q.kind === 'double' && t - q.at > 0.54) {
        const d = len(q, p)
        const speed = [0, 0.43, 1.13, 2.52][delayed]
        const x = q.x + dt * speed * Math.sin(q.yaw),
          z = q.z + dt * speed * Math.cos(q.yaw)
        q.mimic = 0
        if (d > 1.45 && speed && walkable(map, x, z, 0.26) && clear(map, q, p)) {
          q.x = x
          q.z = z
          q.mimic = delayed
        }
      }
      if (map.idx === 2) {
        q.rippleTime = Math.min(8.82, (q.rippleTime ?? 0) + dt * [0.28, 0.66, 0.98, 1.84][delayed])
      }
    }
    if (len(track, p) > 0.76) {
      if (t - track.last > 4 || !clear(map, track, p)) track.walk = []
      track.x = p.x
      track.z = p.z
      track.last = t
      track.walk.push([Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100])
      if (track.walk.length > 10) track.walk.shift()
    }
    if (
      !(g.rest.get(p.id) > t) &&
      !p.gait &&
      track.walk.length >= 6 &&
      t - track.last > 0.34 &&
      t - track.last < 2.6
    )
      eligible.push({ p, track })
  }
  if (!eligible.length || t < g.nextTrace || s.after || s.incident || s.open || g.nextOmen - t < 5) return
  const { p, track } = eligible[Math.floor(g.traceDie() * eligible.length)]
  if ([g, ...g.echoes].some((a) => a.enemy.active && a.enemy.mode === 'hunt' && len(p, a.enemy) < 15)) return
  const path = track.walk.slice(0, -1)
  const at = t + 0.17,
    beat = 0.32 + 0.15 * g.traceDie()
  s.after = { at, beat, path, end: at + path.length * beat + 0.42 }
  track.walk = []
  g.nextTrace = t + 48 + g.traceDie() * 46
}
