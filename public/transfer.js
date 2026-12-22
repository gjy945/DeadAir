import { campaign, clear, len } from './levels.js'

// 旧档按原有十个槽位走。独立的夜班录像结束后回到选关，不能从中偷看主线。
export function destination(id, continuous) {
  return continuous ? campaign.next(id) : id < 9 ? id + 1 : undefined
}

export function approaching(map, s) {
  if (s.open || s.road?.turn) return true
  if (map.zones.length) return s.stage === map.zones.length - 1
  return (s.done?.length || 0) >= ({ 10: 3, 11: 2, 12: 7, 13: 6, 15: 7, 16: 8, 17: 7, 18: 8, 19: 7, 20: 7, 21: 7, 22: 11, 23: 11, 24: 12, 25: 14, 26: 9, 27: 13, 28: 12, 29: 12 }[map.episode] ?? Infinity)
}

// 使用关卡已经取得许可的现场录音。短促的录音间隔触发，不循环播放。
const cues = [
  null,
  ['motor', 0.38, 0.81],
  ['surf', 0.38, 1],
  ['engine', 0.39, 0.87],
  ['mech', 0.48, 0.93],
  ['page', 0.64, 0.82],
  ['hiss', 0.27, 0.78],
  ['record', 0.27, 0.94],
  ['claps', 0.4, 0.88],
  ['air', 0.44, 0.65],
  ['clank', 0.55, 0.86],
  ['switch', 0.44, 0.91],
  ['dog', 0.53, 0.94],
  ['woodFoot', 0.6, 0.83],
  ['engine', 0.47, 0.95],
  ['air', 0.68, 1.14],
  ['record', 0.64, 1.15],
  ['air', 0.67, 0.92],
  ['motor', 0.55, 1.08],
  ['air', 0.58, 0.83],
  ['whine', 0.47, 0.77],
  ['wood', 0.53, 0.86],
  ['glass', 0.42, 0.73],
  ['surf', 0.52, 0.84],
  ['whine', 0.44, 0.74],
  ['water', 0.55, 0.82],
  ['grit', 0.58, 0.67],
  ['wing', 0.63, 0.78],
  ['water', 0.7, 0.94],
  ['splash', 0.53, 0.72],
]
export function crossingSound(map, p, state) {
  const id = destination(map.episode, state.continuous)
  if (!cues[id] || !approaching(map, state.s)) return
  const gate =
    map.ramp && state.s.repair === 3 && map.ramp.contains(p.x, p.z)
      ? map.ramp.stations[3]
      : map.hatch || map.exit
  const distance = Math.hypot(len(p, gate), (p.baseY || 0) - (gate.baseY || 0))
  if (distance > 12 || Math.abs((p.baseY || 0) - (gate.baseY || 0)) > 2.5) return
  const [sample, gain, rate] = cues[id]
  const transmission = clear(map, p, gate) ? 1 : 0.16
  return {
    gate,
    distance,
    sample,
    rate,
    gain: gain * transmission * (state.s.open ? 1 : 0.48) * (1 - distance / 12) ** 2,
  }
}
