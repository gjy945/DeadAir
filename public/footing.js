// 本地只累计碰撞检测后的主动位移。远端同一快照可能跨多个渲染帧，只计一次。
export class Footing {
  tracks = new Map()
  sample(q, t, distance) {
    const prev = this.tracks.get(q.id)
    if (distance == null && prev?.time === t) return false
    const amount = distance ?? (prev ? Math.hypot(q.x - prev.x, q.z - prev.z) : 0)
    const grounded = q.gait && !q.lift && !q.vy && !q.down && !q.out && q.hidden == null && !q.concealed
    const moving = grounded && amount > 0.00001 && amount < 1.15
    const phase = moving ? (prev?.phase ?? 0) + amount / [1, 0.65, 0.86, 1.36][q.gait] : 0
    this.tracks.set(q.id, { x: q.x, z: q.z, time: t, phase: phase % 1 })
    return phase >= 1
  }
}

// 各类实体的落脚材质、速度和低频重心。巡逻轻擦，追击时加重着地和回弹。
const surfaces = [
  ['metal', 0.65, 57],
  ['step', 0.71, 82],
  ['water', 0.83, 69],
  ['gear', 0.57, 48],
  ['hide', 0.62, 63],
  ['tape', 0.95, 81],
  ['noise', 0.53, 69],
  ['tape', 1.31, 135],
  ['wood', 0.75, 58],
  ['hide', 0.72, 52],
]
export function impact(bus, index, foot, hunt, dist, pan, open) {
  const [key, rate, hz] = surfaces[index]
  const weight =
    ((hunt ? 0.91 : 0.51) * (open ? 1 : 0.34) * Math.max(0, 1 - (dist / 30) ** 2)) / (1 + 0.14 * dist)
  if (weight <= 0) return
  const pitch = rate * (hunt ? 1.14 : 0.92) + (foot % 2) * 0.05
  bus.play(
    bus.buffers?.stomp ? 'stomp' : 'step',
    weight * (index === 7 ? 0.47 : 0.82),
    hunt ? 0.68 : 0.87,
    pan,
    0,
    0.18,
    true,
  )
  bus.play(key, weight * (open ? 0.76 : 0.38), pitch, pan, 0, hunt ? 0.27 : 0.21, true)
  if (hunt && [1, 4, 7].includes(index))
    bus.play(
      index === 7 ? 'tape' : 'step',
      weight * 0.45,
      pitch * 1.33,
      pan,
      index === 4 ? 0.076 : 0.105,
      0.13,
      true,
    )
  bus.tone(hz, hunt ? 0.19 : 0.12, (hunt ? 0.31 : 0.17) * weight, 0, 32, 'sine', pan)
}
