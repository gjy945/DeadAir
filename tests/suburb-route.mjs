// 熟悉路线、沿公路中心通行。跳过战斗与停留，用实际碰撞和速度量出纯移动时长。
import assert from 'node:assert/strict'
import { layout, move, len, point, path, center, near } from '../public/levels.js'
import { homes, crossStreets } from '../public/villas.js'
import { relayOrder } from '../public/suburb.js'
const m = layout(12)
for (const nonce of [0, 1, 16, 17]) {
  const p = { ...m.spawn, baseY: 0, lift: 0, vy: 0, stamina: 1 }
  let road = 80,
    distance = 0,
    elapsed = 0
  function travel(dest) {
    const route = path(m, p, dest)
    assert.ok(route, '缺少路径 ' + JSON.stringify([p.x, p.z, dest]))
    for (const q of route) {
      const length = len(p, q)
      if (!length) continue
      p.yaw = Math.atan2(p.x - q.x, p.z - q.z)
      const frames = Math.ceil((30 * length) / 2.12),
        dt = length / frames / 2.12
      for (let i = 0; i < frames; i++) move(m, p, { fwd: 1, side: 0 }, dt)
      assert.ok(len(p, q) < 0.012, JSON.stringify({ x: p.x, z: p.z, q }))
      elapsed += dt * frames
      distance += length
    }
  }
  for (const n of [...relayOrder(nonce), 0]) {
    const o = m.items.find((o) => o.n === n)
    const h = homes.find((h) => h.radio === n)
    if (n) {
      const dest = h.i + h.f * 6
      if (dest !== road) {
        const cost = (j) => Math.abs(center(j) - p.z) + Math.abs(center(j) - center(h.j))
        const corner = crossStreets.slice().sort((a, b) => cost(a) - cost(b))[0]
        travel(point(road, corner))
        travel(point(dest, corner))
        road = dest
      }
      travel(point(road, h.j))
    }
    travel({ ...point(o.i, o.j), baseY: o.baseY || 0 })
    p.yaw = 0
    assert.equal(near(m, p)?.n, n)
    if (n) travel(point(road, h.j))
  }
  console.log(nonce, '公路通行', Math.round(distance), '米，纯步行', (elapsed / 60).toFixed(2), '分钟')
}
