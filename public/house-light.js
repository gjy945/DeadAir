import * as T from './vendor/three.module.min.js'
import { homes, floorY } from './villas.js'
import { center, len } from './levels.js'
import { relayOrder } from './suburb.js'

// 全区停电，窗外的冷光经百叶缝投进来。室内唯一的暖光来自正在接收信号的电台。
export class HouseLight {
  constructor(root, world) {
    this.world = world
    this.window = new T.SpotLight(0x8baee2, 0, 10.5, 1.06, 0.68, 1.7)
    this.window.castShadow = true
    const shadow = this.window.shadow
    shadow.camera.near = 0.052
    shadow.mapSize.set(1024, 1024)
    shadow.bias = -0.00018
    shadow.normalBias = 0.014
    this.dial = new T.PointLight(0xff9546, 0, 2.65, 1.75)
    this.beams = Array.from({ length: 3 }, () => new T.SpotLight(0xffefd4, 0, 14, 0.41, 0.52, 2))
    for (const b of this.beams) root.add(b, b.target)
    root.add(this.dial, this.window, this.window.target)
    this.houses = homes.map((h) => ({ ...h, x: center(h.i), z: center(h.j) }))
  }
  frame(p, s, t) {
    const { map, u } = this.world
    const h = this.houses.find((q) => Math.abs(q.x - p.x) < 8.8 && Math.abs(q.z - p.z) < 8.8)
    this.window.intensity = this.dial.intensity = 0
    if (h) {
      const inside = 1 - T.MathUtils.smoothstep(Math.max(Math.abs(h.x - p.x), Math.abs(h.z - p.z)), 5.9, 8.8)
      const high = h.storey && (p.baseY || 0) > floorY * 0.5
      const y = high ? floorY : 0
      this.window.position.set(h.x + 0.38 * h.f + 0.27, y + 1.44, h.z + 3.84)
      this.window.target.position.set(h.x - 1.66 * h.f, y + 0.2, h.z - 1.87)
      this.window.intensity = inside * 6.4
      const station = map.items.find((o) => o.n === h.radio)
      if (station && !s.open && [1, 2, 3, 9, 10, 11].includes(h.radio)) {
        const active = relayOrder(s.nonce)[s.done.length] === h.radio
        // 双屋的选择只看街灯，不能用电台亮度预先猜到答案。
        const twin = [2, 3].includes(h.radio) && s.done.length === 1
        this.dial.position.set(station.x - 0.13, (station.baseY || 0) + 1.13, station.z + 0.67)
        this.dial.intensity = inside * (active || twin ? 0.49 + 0.09 * Math.sin(t * 5.4) : 0.035)
      }
    }
    for (const [i, b] of this.beams.entries()) {
      b.intensity = 0
      if (i >= u.beamCount.value) continue
      b.position.copy(u.peers.value[i]).addScaledVector(u.rays.value[i], 0.31)
      b.target.position.copy(b.position).addScaledVector(u.rays.value[i], 5)
      b.intensity = 20 * (1 - T.MathUtils.smoothstep(len(b.position, p), 15, 20))
    }
  }
  dispose() {
    this.window.shadow.dispose()
  }
}
