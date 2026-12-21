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
const surfaces = ['clank', 'dog', 'waterFoot', 'mech', 'bones', 'swish', 'boots', 'wing', 'woodFoot', 'tile']
export function impact(bus, index, foot, hunt, dist, pan, open, grating = false) {
  const weight =
    ((hunt ? 0.91 : 0.51) * (open ? 1 : 0.34) * Math.max(0, 1 - (dist / 30) ** 2)) / (1 + 0.14 * dist)
  if (weight <= 0) return
  const pitch = (hunt ? 1.06 : 0.88) + (foot % 2) * 0.05
  bus.play(surfaces[index], weight * 0.86, pitch, pan, 0, hunt ? 0.28 : 0.23, true)
  bus.play(
    grating ? 'clank' : index === 7 ? 'wing' : index === 2 ? 'splash' : 'stomp',
    weight * (index === 7 ? 0.28 : 0.55),
    pitch * 0.88,
    pan,
    0.016,
    0.18,
    true,
  )
  if (hunt && [1, 4].includes(index))
    bus.play(index === 4 ? 'slime' : 'dog', weight * 0.42, pitch, pan, 0.096, 0.15, true)
}
