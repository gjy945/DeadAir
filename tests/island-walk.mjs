import assert from 'node:assert/strict'
import { shoot } from '../scripts/studio.mjs'
await shoot({ width: 960, height: 540 }, async (page) => {
  const report = await page.evaluate(async () => {
    await sceneData(24)
    const level = w.stream
    const detail = level.root.children.filter(
      (o) => o.name.startsWith('island-brush-') || o.name === 'island-reeds-near',
    )
    function sample(x, z) {
      level.brush({ x, z })
      const poses = new Map()
      for (const m of detail) {
        if (m.count > m.instanceMatrix.count) throw Error('实例数量溢出')
        const a = m.instanceMatrix.array
        for (let k = 0; k < m.count * 16; k += 16) {
          const dx = a[k + 12] - x,
            dz = a[k + 14] - z
          const h = Math.hypot(a[k + 4], a[k + 5], a[k + 6])
          if (!Number.isFinite(h)) throw Error('模型高度无效')
          if (Math.hypot(dx, dz) < 10) poses.set([m.name, a[k + 12], a[k + 14]].join('/'), h)
        }
      }
      return poses
    }
    const start = sample(724, 798)
    let checks = 0
    for (let dz = 0; dz <= 7; dz += 0.25) {
      const next = sample(724 + dz, 798 + dz)
      for (const [id, h] of start) {
        const [, x, z] = id.split('/')
        if (Math.hypot(x - 724 - dz, z - 798 - dz) >= 9.7) continue
        checks++
        if (next.get(id) !== h) throw Error('跨格时近景植物跳变 ' + id)
      }
    }
    sample(720, 1342)
    const back = sample(724, 798)
    return {
      checks,
      count: start.size,
      stable: back.size === start.size && [...start].every(([id, h]) => back.get(id) === h),
    }
  })
  assert.ok(report.count > 50 && report.checks > 1000 && report.stable)
  console.log(report)
})
